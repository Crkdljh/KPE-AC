# KPE-AC project page

This branch contains the project page for [*Kinetic Path Energy for Adaptive Chunking in Vision-Language-Action Models*](https://arxiv.org/abs/2612.10401). The page shows SO-101 robot trials, RoboCasa rollouts with synchronized execution-horizon graphs, and LIBERO results. For the controller and instructions to run an evaluation, see the [main README](https://github.com/Crkdljh/KPE-AC/blob/main/README.md).

[Visit the KPE-AC project page](https://crkdljh.github.io/KPE-AC/).

## Local development

To run the page on your computer, clone this branch and start a local server.

```bash
git clone --branch website --single-branch https://github.com/Crkdljh/KPE-AC.git KPE-AC-website
cd KPE-AC-website
python3 -m http.server 8080 --bind 127.0.0.1
```

Open [the local page](http://127.0.0.1:8080/) and refresh after editing a file.

## Edit the page

| To change | Edit |
| --- | --- |
| Abstract, method, experiment tables, or task choices | [index.html](index.html) |
| Figures, videos, or poster frames | [assets/](assets/). Update the video and poster paths in `index.html`. For RoboCasa, also update the horizon data to match the recording. |
| Layout and typography | [style.css](style.css). The RoboCasa video and chart layout is in [rollout.css](rollout.css). |
| How the horizon markers and numbers follow playback | [page.js](page.js) |
