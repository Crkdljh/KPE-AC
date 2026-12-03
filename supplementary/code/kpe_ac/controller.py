"""RoboCasa controller used for the released Ours results.

KPE is measured in normalized model coordinates; CCC uses time-aligned
actions after the policy output transform, before simulator conversion.
"""
import math
import numpy as np


def select_horizon(actions, diagnostics, previous_actions=None,
                   previous_horizon=None, minimum=5, maximum=50):
    """Return an execution horizon and its KPE/CCC decision variables.

The experiment thresholds RMS correction velocity. It uses all overlapping
actions for CCC and round-half-up when converting to an integer horizon.
"""
    actions = np.asarray(actions, dtype=np.float32)
    energy = np.asarray(diagnostics["kpe_vector_correction_profile"], dtype=np.float32)
    while energy.ndim > 2 and energy.shape[0] == 1:
        energy = energy[0]
    if not 1 <= minimum < maximum <= len(actions):
        raise ValueError("Require 1 <= minimum < maximum <= chunk length")
    if actions.ndim != 2 or energy.shape != (len(actions), 10):
        raise ValueError("Expected actions [H,D] and correction energies [H,10]")
    if not np.isfinite(actions).all() or not np.isfinite(energy).all():
        raise ValueError("Actions and correction energy must be finite")
    if (energy < 0).any():
        raise ValueError("Correction energy must be nonnegative")

    flow_t = np.asarray(diagnostics["flow_t"], dtype=np.float32).reshape(-1)
    if len(flow_t) != 10 or not np.isfinite(flow_t).all():
        raise ValueError("Expected ten finite flow times")
    dt = float(np.median(np.abs(np.diff(flow_t))))
    if dt <= 0:
        raise ValueError("Flow interval must be positive")
    # Preserve the original float32 reduction, then float64 threshold arithmetic.
    density = (np.sum(energy[:, -5:], axis=-1) / (5 * dt)).astype(np.float64)
    rms = np.sqrt(np.maximum(2.0 * density, 0.0))
    candidates = rms[minimum:maximum]
    r = float(np.sqrt(np.mean(np.square(candidates))))
    m = float(np.max(candidates))
    concentration = float(np.clip(1.0 - r / m, 0.0, 1.0)) if m > np.finfo(np.float64).eps else 0.0
    threshold = (1.0 - concentration) * m + concentration * r
    crossings = np.flatnonzero(candidates > threshold)
    candidate = int(minimum + crossings[0]) if len(crossings) else maximum

    revision = None
    overlap = 0
    if previous_actions is not None and previous_horizon is not None:
        previous = np.asarray(previous_actions, dtype=np.float32)
        if previous.ndim != 2 or previous.shape[1] != actions.shape[1]:
            raise ValueError("Consecutive chunks must have the same action dimension")
        if not np.isfinite(previous).all() or not 0 <= previous_horizon <= len(previous):
            raise ValueError("Invalid previous chunk or executed horizon")
        overlap = min(len(actions), len(previous) - previous_horizon)
        if overlap > 0:
            old = previous[previous_horizon:previous_horizon + overlap]
            new = actions[:overlap]
            numerator = float(np.linalg.norm(new - old))
            denominator = float(np.linalg.norm(new) + np.linalg.norm(old) + np.finfo(np.float32).eps)
            revision = float(np.clip(numerator / denominator, 0.0, 1.0))

    horizon = candidate
    if revision is not None:
        discounted = minimum + (1.0 - revision) * (candidate - minimum)
        horizon = int(np.clip(math.floor(discounted + 0.5), minimum, candidate))
    return horizon, {"kpe_horizon": candidate, "ccc_revision": revision,
                     "overlap": overlap, "rms_threshold": threshold,
                     "selected_horizon": horizon}
