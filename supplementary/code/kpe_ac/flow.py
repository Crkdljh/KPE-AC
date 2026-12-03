"""Single-generation flow sampler, adapted from the pinned OpenPI Pi0 sampler.

Velocities are recorded during the original ten Euler updates; no extra
policy evaluation is added. Only the active 12 action dimensions enter KPE.
"""
import einops
import jax
import jax.numpy as jnp
from openpi.models import model as _model
from openpi.models.pi0 import make_attn_mask
from openpi.shared import array_typing as at

def sample_with_correction(
    self,
    rng: at.KeyArrayLike,
    observation: _model.Observation,
    *,
    num_steps: int | at.Int[at.Array, ""] = 10,
    noise: at.Float[at.Array, "b ah ad"] | None = None,
    diagnostic_action_dim: int | at.Int[at.Array, ""] | None = None,
) -> dict:
    observation = _model.preprocess_observation(None, observation, train=False)
    dt = -1.0 / num_steps
    batch_size = observation.state.shape[0]
    if noise is None:
        noise = jax.random.normal(rng, (batch_size, self.action_horizon, self.action_dim))

    if diagnostic_action_dim is None:
        diagnostic_action_dim = self.action_dim
    dim_mask = (jnp.arange(self.action_dim) < diagnostic_action_dim).astype(noise.dtype)

    prefix_tokens, prefix_mask, prefix_ar_mask = self.embed_prefix(observation)
    prefix_attn_mask = make_attn_mask(prefix_mask, prefix_ar_mask)
    positions = jnp.cumsum(prefix_mask, axis=1) - 1
    _, kv_cache = self.PaliGemma.llm([prefix_tokens, None], mask=prefix_attn_mask, positions=positions)

    flow_t = 1.0 + jnp.arange(num_steps, dtype=noise.dtype) * dt

    def step(x_t, time):
        suffix_tokens, suffix_mask, suffix_ar_mask, adarms_cond = self.embed_suffix(
            observation, x_t, jnp.broadcast_to(time, batch_size)
        )
        suffix_attn_mask = make_attn_mask(suffix_mask, suffix_ar_mask)
        prefix_attn_mask = einops.repeat(prefix_mask, "b p -> b s p", s=suffix_tokens.shape[1])
        full_attn_mask = jnp.concatenate([prefix_attn_mask, suffix_attn_mask], axis=-1)
        positions = jnp.sum(prefix_mask, axis=-1)[:, None] + jnp.cumsum(suffix_mask, axis=-1) - 1

        (prefix_out, suffix_out), _ = self.PaliGemma.llm(
            [None, suffix_tokens],
            mask=full_attn_mask,
            positions=positions,
            kv_cache=kv_cache,
            adarms_cond=[None, adarms_cond],
        )
        assert prefix_out is None
        v_t = self.action_out_proj(suffix_out[:, -self.action_horizon :])
        return x_t + dt * v_t, v_t

    x_0, velocity_by_solver = jax.lax.scan(step, noise, flow_t)
    velocity_profile = jnp.transpose(velocity_by_solver, (1, 2, 0, 3))
    solver_weight = jnp.asarray(abs(dt), dtype=velocity_profile.dtype)
    total_solver_weight = jnp.asarray(num_steps, dtype=velocity_profile.dtype) * solver_weight
    direct_velocity = (
        jnp.sum(velocity_profile * solver_weight, axis=2)
        / jnp.maximum(total_solver_weight, jnp.finfo(velocity_profile.dtype).eps)
    )
    velocity_residual = velocity_profile - direct_velocity[:, :, None, :]
    vector_correction_profile_by_dim = (
        0.5
        * jnp.square(velocity_residual)
        * dim_mask[None, None, None, :]
        * solver_weight
    )
    vector_correction_profile = jnp.sum(
        vector_correction_profile_by_dim, axis=-1
    )
    return {"actions": x_0, "diagnostics": {
        "kpe_vector_correction_profile": vector_correction_profile,
        "flow_t": jnp.broadcast_to(flow_t, (batch_size, num_steps)),
    }}
