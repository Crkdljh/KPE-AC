# KPE-AC

**Kinetic Path Energy for Adaptive Chunking in Vision-Language-Action Models**

Junhyuk Lee, Mangyu Kong, Sekwon Oh, and Euntai Kim (corresponding author)  
Yonsei University

[Paper (PDF)](paper/KPE-AC.pdf) · [RoboCasa code and setup](supplementary/README.md) · [Project page source](https://github.com/CrookdGenius/KPE-AC/tree/website)

KPE-AC chooses how many actions a vision-language-action model executes before it observes the scene again. It measures late corrections along the flow that generates an action chunk and checks whether successive chunks agree on their overlapping actions. The paper evaluates this approach in RoboCasa, LIBERO, and real-world manipulation.

The supplementary code covers the RoboCasa evaluation. It includes the action sampler, execution-horizon controller, configuration, and instructions for running the policy and aggregating episode outcomes. For the exact threshold used in the submitted implementation, see the [implementation note](supplementary/README.md#implementation-note).
