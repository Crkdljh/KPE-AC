<h1 align="center">KPE-AC: Kinetic Path Energy for Adaptive Chunking in Vision-Language-Action Models</h1>

<p align="center"><strong>ICLR 2027</strong></p>

<p align="center">
  <strong>Junhyuk Lee</strong><sup>*</sup> · <strong>Mangyu Kong</strong><sup>*</sup> · <strong>Sekwon Oh</strong> · <strong>Euntai Kim</strong><sup>†</sup><br>
  Yonsei University<br>
  <sup>*</sup> These authors contributed equally. &nbsp; · &nbsp; <sup>†</sup> Corresponding author.
</p>

<p align="center">
  <a href="https://arxiv.org/abs/2612.10401"><img src="https://raw.githubusercontent.com/Crkdljh/KPE-AC/e3aa438f5174fda35512098a1f7f0353d4012632/assets/readme/arxiv.svg" alt="arXiv:2612.10401"></a>
  &nbsp;
  <a href="https://crkdljh.github.io/KPE-AC/"><img src="https://raw.githubusercontent.com/Crkdljh/KPE-AC/e3aa438f5174fda35512098a1f7f0353d4012632/assets/readme/website.svg" alt="Project page"></a>
</p>

<p align="center">
  <img src="assets/readme/overview.png" width="920" alt="A robot receives the instruction Turn On Stove. Its action expert generates a chunk, and the correction energy along that chunk determines a candidate execution horizon.">
</p>

## Overview

KPE-AC chooses how many actions a vision-language-action policy executes before looking at the scene again. This repository contains the KPE-AC controller, a π₀.₅ policy server, and a RoboCasa evaluator. Start with the CPU tests, then run a simulated episode to inspect how the execution horizon changes at each policy query.

## Quick start

The controller tests run on a CPU with Python and NumPy.

```bash
git clone https://github.com/Crkdljh/KPE-AC.git
cd KPE-AC/supplementary
python3 -m venv .venv-controller
source .venv-controller/bin/activate
python -m pip install numpy
PYTHONPATH=code python -m unittest discover -s code/tests -v
deactivate
```

The seven tests should finish with `OK`. They cover cases such as a constant-velocity chunk retaining all 50 actions and disagreement between consecutive chunks shortening execution to the five-action minimum.

## Prepare RoboCasa and the checkpoint

Run the simulator on Linux with Python 3.11, an NVIDIA GPU, and EGL. From `supplementary/`, follow the first two sections of the setup guide to clone the pinned OpenPI, RoboCasa, and robosuite revisions and install them in the same environment. The guide includes the CUDA 12 setup used for the x86-64 integration check. [Environment setup](supplementary/docs/SETUP.md#1-source-dependencies) · [Dependency revisions](supplementary/configs/dependencies.json)

RoboCasa renders the camera observations during each rollout. The inputs to download are the kitchen assets and a pretrained π₀.₅ checkpoint. With the simulator environment active, run these commands from `supplementary/`. [Public RoboCasa checkpoint](https://huggingface.co/robocasa/robocasa365_checkpoints/tree/main/pi05_pretrain_human300/multitask_learning/75000)

```bash
python -m robocasa.scripts.setup_macros
python -m robocasa.scripts.download_kitchen_assets

checkpoint=pi05_pretrain_human300/multitask_learning/75000
huggingface-cli download robocasa/robocasa365_checkpoints \
  --include "$checkpoint/_CHECKPOINT_METADATA" "$checkpoint/assets/*" "$checkpoint/params/**" \
  --local-dir checkpoints
```

Keep the model weights and action normalization statistics together under `75000/`. The policy server loads them when it starts.

```text
supplementary/
├── third_party/
│   ├── openpi/                # Includes the simulator environment at .venv/
│   ├── robocasa/
│   └── robosuite/
└── checkpoints/pi05_pretrain_human300/multitask_learning/75000/
    ├── _CHECKPOINT_METADATA
    ├── assets/norm_stats.json
    └── params/
```

## Run the evaluation

Open **two terminals** in `KPE-AC/supplementary/` and run this block in both. The policy server and simulator communicate locally on port `8000`.

```bash
source third_party/openpi/.venv/bin/activate
export PYTHONPATH="$PWD/code:$PWD/third_party/openpi/src:$PWD/third_party/openpi/packages/openpi-client/src:$PWD/third_party/robocasa:$PWD/third_party/robosuite"
export MUJOCO_GL=egl PYOPENGL_PLATFORM=egl XLA_PYTHON_CLIENT_PREALLOCATE=false
```

**Terminal 1 · Start the policy server**

```bash
python -m kpe_ac.serve \
  --checkpoint checkpoints/pi05_pretrain_human300/multitask_learning/75000
```

**Terminal 2 · Try one episode**

```bash
python -m kpe_ac.evaluate --task CoffeeSetupMug --episodes 1 \
  --max-steps 20 --output outputs/smoke
```

The 20-step run checks the model and simulator connection. To inspect horizon decisions for an entire episode, omit `--max-steps 20` and use a new output directory.

**Terminal 2 · Evaluate all 28 tasks**

After the short run, restart the server in Terminal 1 to reset its random stream. Leave that server running through all 28 tasks. The default configuration runs 50 episodes per task with environment seed 7. Each evaluation creates a fresh output directory. [Task list and configuration](supplementary/configs/robocasa_ours.json)

```bash
python -m kpe_ac.evaluate --output outputs/robocasa_ours
python code/aggregate_results.py \
  --episodes outputs/robocasa_ours/episodes.csv \
  --output outputs/robocasa_ours/summary.json
```

## Read the outputs

| File | What to look for |
| --- | --- |
| `config.json` | Effective task list, environment seed, and episode settings for this run. |
| `episodes.csv` | One row per episode. `success` is 0 or 1. `environment_steps` counts executed actions and `policy_queries` counts model calls. |
| `decisions.jsonl` | One record per query. Compare `kpe_horizon` with `selected_horizon` at a given `environment_step` to see when cross-chunk consistency shortened a plan. |
| `summary.json` | The aggregation command writes per-group and overall `success_rate_pct` and `generated_chunks_per_100_steps`. |

This example prints the two horizons side by side for each query in the short run.

```bash
python - <<'PY'
import json

with open('outputs/smoke/decisions.jsonl') as log:
    for line in log:
        decision = json.loads(line)
        step = decision['environment_step']
        candidate = decision['kpe_horizon']
        selected = decision['selected_horizon']
        print(f"step {step:3d}   KPE {candidate:2d}   selected {selected:2d}")
PY
```

## Code layout

| Path | Responsibility |
| --- | --- |
| [supplementary/code/kpe_ac/flow.py](supplementary/code/kpe_ac/flow.py) | Generates a chunk and records action-wise corrections during denoising. |
| [supplementary/code/kpe_ac/controller.py](supplementary/code/kpe_ac/controller.py) | Selects the KPE candidate horizon and checks the overlap with the previous chunk. |
| [supplementary/code/kpe_ac/policy.py](supplementary/code/kpe_ac/policy.py) · [serve.py](supplementary/code/kpe_ac/serve.py) | Wrap the pretrained policy and serve actions and diagnostics over WebSocket. |
| [supplementary/code/kpe_ac/evaluate.py](supplementary/code/kpe_ac/evaluate.py) | Runs each task, executes the selected actions, and logs episodes and decisions. |
| [supplementary/code/aggregate_results.py](supplementary/code/aggregate_results.py) | Validates the episode records and computes success rates and query counts. |
| [supplementary/configs/](supplementary/configs) · [supplementary/docs/](supplementary/docs) | Task splits, rollout settings, pinned dependency revisions, setup, and evaluation protocol. |

## RoboCasa results

**Table 1. Success rates (%) on 28 RoboCasa tasks.** Entries report mean ± SD across three environment seeds, with 50 episodes per task and seed. *h* denotes the execution horizon.

<picture>
  <source media="(max-width: 690px)" srcset="assets/readme/robocasa-table1-mobile.svg">
  <img src="assets/readme/robocasa-table1.svg" width="960" alt="RoboCasa success rates. KPE-AC achieves the highest overall result, 49.62 ± 1.20%. Full results follow in the text table.">
</picture>

**Bold** and <ins>underlined</ins> means mark the best and second-best results for each task group and overall.

<sup>†</sup> At each query, the random-horizon control independently samples from a fixed histogram of KPE-AC’s selected horizons pooled over successful and failed rollouts, without conditioning on the current observation.

<details>
<summary>View Table 1 as text</summary>

<table>
  <thead>
    <tr>
      <th rowspan="2" scope="col">Method</th>
      <th colspan="5" scope="colgroup">Success Rate (%) ↑</th>
    </tr>
    <tr>
      <th scope="col">Relocation</th>
      <th scope="col">Container</th>
      <th scope="col">Rotation</th>
      <th scope="col">Button</th>
      <th scope="col">Overall</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td colspan="6"><em>Fixed horizon</em></td>
    </tr>
    <tr>
      <td>π<sub>0.5</sub> (<i>h</i>=5)</td>
      <td align="right">54.10&#8239;±&#8239;0.87</td>
      <td align="right">46.48&#8239;±&#8239;0.72</td>
      <td align="right">40.38&#8239;±&#8239;5.67</td>
      <td align="right">22.38&#8239;±&#8239;2.14</td>
      <td align="right">40.83&#8239;±&#8239;1.16</td>
    </tr>
    <tr>
      <td>π<sub>0.5</sub> (<i>h</i>=10)</td>
      <td align="right"><ins>60.67</ins>&#8239;±&#8239;2.75</td>
      <td align="right">52.29&#8239;±&#8239;0.76</td>
      <td align="right"><strong>46.38</strong>&#8239;±&#8239;3.06</td>
      <td align="right">29.24&#8239;±&#8239;2.92</td>
      <td align="right">47.14&#8239;±&#8239;1.04</td>
    </tr>
    <tr>
      <td>π<sub>0.5</sub> (<i>h</i>=30)</td>
      <td align="right">59.90&#8239;±&#8239;3.00</td>
      <td align="right">57.76&#8239;±&#8239;1.03</td>
      <td align="right">44.57&#8239;±&#8239;3.48</td>
      <td align="right"><strong>32.48</strong>&#8239;±&#8239;2.75</td>
      <td align="right"><ins>48.68</ins>&#8239;±&#8239;0.97</td>
    </tr>
    <tr>
      <td>π<sub>0.5</sub> (<i>h</i>=50)</td>
      <td align="right">52.76&#8239;±&#8239;1.47</td>
      <td align="right">56.67&#8239;±&#8239;1.44</td>
      <td align="right">39.81&#8239;±&#8239;0.59</td>
      <td align="right">26.38&#8239;±&#8239;1.86</td>
      <td align="right">43.90&#8239;±&#8239;0.46</td>
    </tr>
  </tbody>
  <tbody>
    <tr>
      <td colspan="6"><em>Adaptive horizon</em></td>
    </tr>
    <tr>
      <td>AAC (<i>N</i>=20)</td>
      <td align="right">52.57&#8239;±&#8239;2.00</td>
      <td align="right">54.29&#8239;±&#8239;3.37</td>
      <td align="right">36.67&#8239;±&#8239;1.67</td>
      <td align="right">25.33&#8239;±&#8239;1.00</td>
      <td align="right">42.21&#8239;±&#8239;0.19</td>
    </tr>
    <tr>
      <td>AutoHorizon</td>
      <td align="right">54.57&#8239;±&#8239;1.43</td>
      <td align="right">58.29&#8239;±&#8239;1.48</td>
      <td align="right">38.86&#8239;±&#8239;2.23</td>
      <td align="right"><ins>31.90</ins>&#8239;±&#8239;2.92</td>
      <td align="right">45.90&#8239;±&#8239;1.34</td>
    </tr>
    <tr>
      <td>Random horizon<sup>†</sup></td>
      <td align="right">55.94&#8239;±&#8239;1.05</td>
      <td align="right"><ins>58.54</ins>&#8239;±&#8239;2.93</td>
      <td align="right">42.81&#8239;±&#8239;1.30</td>
      <td align="right">30.48&#8239;±&#8239;5.04</td>
      <td align="right">46.94&#8239;±&#8239;1.98</td>
    </tr>
    <tr>
      <td><strong>KPE-AC (ours)</strong></td>
      <td align="right"><strong>61.52</strong>&#8239;±&#8239;2.92</td>
      <td align="right"><strong>61.33</strong>&#8239;±&#8239;0.66</td>
      <td align="right"><ins>44.95</ins>&#8239;±&#8239;2.46</td>
      <td align="right">30.67&#8239;±&#8239;4.36</td>
      <td align="right"><strong>49.62</strong>&#8239;±&#8239;1.20</td>
    </tr>
  </tbody>
</table>

</details>

## Citation

```bibtex
@misc{kpeac2026,
  title  = {{KPE-AC}: Kinetic Path Energy for Adaptive Chunking in Vision-Language-Action Models},
  author = {Lee, Junhyuk and Kong, Mangyu and Oh, Sekwon and Kim, Euntai},
  year   = {2026},
  eprint = {2612.10401},
  archivePrefix = {arXiv},
  primaryClass = {cs.RO},
  url = {https://arxiv.org/abs/2612.10401}
}
```
