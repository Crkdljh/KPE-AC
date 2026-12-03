# Compared methods (information only)

All RoboCasa methods used the same pi0.5 checkpoint and evaluation protocol.
This release contains only KPE-AC code and outcomes.

- **AAC:** Adaptive Action Chunking at Inference-time for Vision-Language-Action
  Models, https://arxiv.org/abs/2604.04161. We used an adaptation of the authors'
  entropy-based selector with 20 candidate chunks per query and the movement
  threshold 3.0. Official implementations:
  https://github.com/Adaptive-Action-Chunking.
- **AutoHorizon:** VLA Knows Its Limits: Adaptive Execution Horizons for Robot
  Policies, https://arxiv.org/abs/2602.21445. We adapted the released bidirectional
  selector to JAX: action self-attention from the third denoising step,
  averaged over layers and heads; entropy quantile 0.9, hold threshold 0.3,
  and execution bounds [1,50]. Each query generated one chunk.

Neither method's implementation or results are redistributed in this package.
