<h1 align="center">KPE-AC: Kinetic Path Energy for Adaptive Chunking in Vision-Language-Action Models</h1>

<p align="center">
  <strong>Junhyuk Lee</strong> · <strong>Mangyu Kong</strong> · <strong>Sekwon Oh</strong> · <strong>Euntai Kim</strong><sup>*</sup><br>
  Yonsei University &nbsp; · &nbsp; <sup>*</sup>Corresponding author
</p>

<p align="center">
  <a href="paper/KPE-AC.pdf"><img src="assets/readme/paper.svg" alt="Read the paper (PDF)"></a>
  &nbsp;
  <a href="https://github.com/CrookdGenius/KPE-AC/tree/website"><img src="assets/readme/website.svg" alt="Browse the project page source"></a>
  &nbsp;
  <a href="supplementary/README.md"><img src="assets/readme/code.svg" alt="Open the RoboCasa code and setup guide"></a>
</p>

<p align="center">
  <img src="assets/readme/overview.png" width="920" alt="A robot receives the instruction Turn On Stove. Its action expert generates a chunk, and the correction energy along that chunk determines a candidate execution horizon.">
</p>

## Overview

**How many actions should a robot execute before looking again?** A vision-language-action policy can generate a whole sequence of actions in one query. KPE-AC looks inside that generation process to decide how much of the sequence the robot should follow.

1. **Read the current chunk.** Late corrections along the denoising path reveal which predicted actions are still changing. KPE-AC uses this signal to select a candidate execution horizon.
2. **Check the previous plan.** Cross-Chunk Consistency compares the actions that two consecutive plans predict for the same future time steps. If the plans diverge, the robot can reobserve sooner.

<details>
<summary><strong>See how KPE and Cross-Chunk Consistency select the horizon</strong></summary>

<img src="assets/readme/method.png" width="920" alt="Two stages of KPE-AC. The first computes action-wise correction energy over late denoising steps. The second checks overlapping predictions to choose the executed prefix.">

</details>

## RoboCasa results

The RoboCasa evaluation uses **π₀.₅ + KPE-AC** on 28 tasks, with 50 episodes per task and environment seed 7. The policy completed **691 of 1,400 episodes (49.36%)**.

| Task group | Successful episodes | Success rate |
| :--- | ---: | ---: |
| Relocation | 227 / 350 | 64.86% |
| Container | 212 / 350 | 60.57% |
| Rotation | 148 / 350 | 42.29% |
| Button | 104 / 350 | 29.71% |
| **Overall** | **691 / 1,400** | **49.36%** |

Each group contains seven tasks. These counts come from the recorded run accompanying the submitted code. The paper also reports means across three seeds and comparisons with fixed and adaptive horizons. [Evaluation configuration](supplementary/configs/robocasa_ours.json) · [Aggregation script](supplementary/code/aggregate_results.py) · [Full benchmark results](paper/KPE-AC.pdf)

## Run the RoboCasa code

From the repository root, run the controller tests in a Python environment with NumPy installed.

```bash
cd supplementary
PYTHONPATH=code python -m unittest discover -s code/tests -v
```

| To… | Start here |
| :--- | :--- |
| Set up the simulator and checkpoint | [Installation and dependencies](supplementary/docs/SETUP.md) |
| Inspect the generation and horizon selection code | [Flow sampler](supplementary/code/kpe_ac/flow.py) · [Execution-horizon controller](supplementary/code/kpe_ac/controller.py) |
| Run a rollout or the 28-task evaluation | [RoboCasa evaluation guide](supplementary/README.md) · [Task configuration](supplementary/configs/robocasa_ours.json) |

## Citation

```bibtex
@misc{lee2026kpeac,
  title  = {{KPE-AC}: Kinetic Path Energy for Adaptive Chunking in Vision-Language-Action Models},
  author = {Lee, Junhyuk and Kong, Mangyu and Oh, Sekwon and Kim, Euntai},
  year   = {2026},
  note   = {Preprint}
}
```
