# Release checks

The release was checked against the original evaluation implementation before
packaging. These checks establish that the extracted code preserves the
executed method; they are not additional benchmark evaluations.

| Check | Result |
| --- | --- |
| Controller comparison on 3,000 randomized inputs | Candidate and final horizons matched exactly; threshold differences below 1e-12 |
| Seven controller unit tests | Passed |
| Original vs. released sampler on a real RoboCasa observation and the public checkpoint, with identical noise | Maximum absolute difference was 0 for both generated actions and correction energies |
| Checkpoint, transforms, and controller integration | Returned a 50-by-12 action chunk and 50-by-10 correction profile; executed the selected 12 actions in RoboCasa |
| Released server and evaluator over WebSocket | CoffeeSetupMug smoke test completed 20 environment steps and two policy queries; CSV, decision log, and aggregation succeeded |
| Included result CSV | Validated all 28 tasks and 1,400 episodes; reproduced 691 successes and the supplied group/overall summary |
| Six MP4 files | Fully decoded; H.264 video, 960-by-600 pixels, no audio |
| Precise Placement recordings | All source frames retained at 15 fps; paired front/wrist frame counts match and recorded sampling times differ by less than 18 ms |

The sampler and integration checks used the clean pinned OpenPI source, the
public RoboCasa checkpoint, and a working x86-64 environment with a TITAN RTX,
Python 3.11, JAX 0.5.3, and Flax 0.10.2. Environment preparation was documented
from the working setup; a fresh operating-system installation was not part
of these checks. The reported 1,400-episode evaluation used the GB10 runtime
recorded in `configs/runtime_versions.json`; it was not rerun for packaging.

The 20-step smoke test checks software integration only. It is deliberately
shorter than a task episode and is excluded from all released benchmark
results. See the main README for the reproducible unit-test, aggregation,
and smoke-test commands.
