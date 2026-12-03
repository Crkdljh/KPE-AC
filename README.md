<h1 align="center">KPE-AC: Kinetic Path Energy for Adaptive Chunking in Vision-Language-Action Models</h1>

<p align="center">
  <strong>Junhyuk Lee</strong> · <strong>Mangyu Kong</strong> · <strong>Sekwon Oh</strong> · <strong>Euntai Kim</strong><sup>*</sup><br>
  Yonsei University &nbsp; · &nbsp; <sup>*</sup>Corresponding author
</p>

<p align="center">
  <img src="assets/readme/arxiv.svg" alt="arXiv (coming soon)">
  &nbsp;
  <a href="http://localhost:59306/preview/"><img src="assets/readme/website.svg" alt="Project page"></a>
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
