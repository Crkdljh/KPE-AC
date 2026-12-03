# RoboCasa evaluation and implementation

## Evaluation

The released result corresponds to a shared pi0.5 policy checkpoint, prediction
horizon 50, and ten uniformly spaced Euler updates. The exact 28 tasks and
their target/pretrain splits are in `configs/robocasa_ours.json`, in execution
order. Each task uses 50 episodes and environment seed 7. The policy server
starts with JAX key 0 and retains its RNG state across tasks. Episodes reset
the controller's previous-chunk state, not the policy RNG.

Use the pinned RoboCasa task horizons, three 224-by-224 camera inputs, and
the original state concatenation and action conversion. Terminate on
`info["success"]` or the task horizon. CCC compares the post-transform 12D
action chunks before `robocasa.utils.env_utils.convert_action`.

## Correction energy

The sampler records its velocities v[k] during the existing ten updates.
For each action, the reference velocity is the weighted mean over all ten
updates. The per-interval energy is

    e[i,k] = 0.5 * abs(dt) * sum_d (v[i,k,d] - mean_v[i,d])^2

Only the 12 active dimensions are included; padded dimensions are excluded.
The last five updates contribute to late energy E[i]. OpenPI evaluates its
flow time at 1.0, 0.9, ..., 0.1. The final five updates cover noise-to-action
time [0.5, 1.0]. The reference remains the mean over all ten updates.

## Horizon selection used in the released evaluation

The controller uses RMS correction velocity

    s[i] = sqrt(2 * E[i] / late_interval_duration).

There is no action-index smoothing. For candidate indices i = 5, ..., 49:

    r = sqrt(mean_i s[i]^2)
    m = max_i s[i]
    q = clip(1 - r/m, 0, 1)       (q = 0 when m is effectively zero)
    threshold = (1-q)*m + q*r

The KPE horizon is the first zero-based index whose s[i] is strictly above
the threshold, or 50 if none crosses it. Thus the crossing action itself is
not executed and at least five actions are retained. The implementation
preserves the original float32 energy reduction and float64 threshold
arithmetic, including its strict comparison and round-half-up convention.

## Cross-chunk consistency

After the previous chunk executes h actions, compare its remaining actions
against the time-aligned prefix of the current chunk over the entire overlap:

    revision = ||new - old||_F / (||new||_F + ||old||_F + float32_epsilon)
    h = floor(5 + (1-revision)*(h_KPE-5) + 0.5)

Clip revision to [0,1] and h to [5,h_KPE]. The first query and a fully
exhausted previous chunk use h_KPE without a CCC discount. Predicted actions
are not blended or modified by CCC.

## Included results

`robocasa_ours_episodes.csv` has one row per task/episode (zero-based episode
index). `success` is binary; `environment_steps` is the number of executed
actions; `policy_queries` includes every query before episode termination.
Group success rates pool 350 episodes each; the overall rate pools 1,400.
Generated chunks per 100 steps is 100 times total queries divided by total
executed steps, including successes and failures. It is not an average of
episode-wise ratios. No FLOPs estimation or baseline results are included.

This release extracts the active sampler/controller/evaluation path from the
experiment code and removes unused methods and diagnostic logging. Controller
equivalence and sampler checks are summarized in `VALIDATION.md`.
