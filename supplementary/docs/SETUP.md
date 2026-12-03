# Environment and external resources

The package is a small inference/evaluation layer. Install the public OpenPI,
RoboCasa, and robosuite dependencies separately. Do not replace these pinned
versions with their current main branches when comparing results.

## 1. Source dependencies

From the supplementary directory:

```bash
mkdir -p third_party
git clone https://github.com/robocasa-benchmark/openpi.git third_party/openpi
git -C third_party/openpi checkout 5a6beda9ff99da30b4e1b59320f6a32971d7c397
git clone https://github.com/robocasa/robocasa.git third_party/robocasa
git -C third_party/robocasa checkout be22d659b02db8f6d7f3a3c3edc742934fdcbaae
git clone https://github.com/ARISE-Initiative/robosuite.git third_party/robosuite
git -C third_party/robosuite checkout 232ce7d4a6ed89c949a9aba024a05c8c32fdd08b
```

No patch to these repositories is required by this package. The task list is
in our JSON configuration rather than a change to RoboCasa's task registry.
Checkpoint normalization statistics are loaded from the checkpoint assets.

## 2. Python and GPU runtime

Use Linux, Python 3.11, an NVIDIA GPU, and EGL for headless rendering. A 24 GB
GPU was used for the package's model/integration check. The original reported
evaluation used NVIDIA GB10. Its exact numerical package versions are in
`configs/runtime_versions.json`.

For x86-64 CUDA 12 systems, start from the pinned OpenPI installation procedure:

```bash
cd third_party/openpi
GIT_LFS_SKIP_SMUDGE=1 uv sync --frozen --no-dev
source .venv/bin/activate
cd ../..
```

Install robosuite and RoboCasa in that same environment, following their
pinned repository READMEs. Required system libraries include EGL/OpenGL,
GLFW, OSMesa, GLib, and FFmpeg. On Ubuntu these are provided by `libegl1`,
`libgl1`, `libglfw3-dev`, `libosmesa6-dev`, `libglib2.0-0`, and `ffmpeg`.

The working installation sequence used for the simulator integration is:

```bash
uv pip install -e third_party/robosuite -e third_party/robocasa
uv pip install "huggingface-hub==0.32.3" "protobuf==4.25.8" \
  "rerun-sdk==0.23.1" "wandb==0.19.11" "transformers==4.53.2" \
  "gymnasium==0.29.1" "qpsolvers[quadprog]>=4.3.1"
```

The simulator's legacy `tianshou` dependency advertises an older protobuf
constraint; the original runtime uses the above protobuf version for OpenPI.
Use separate environments for this release and unrelated projects. The
upstream OpenPI lock targets JAX 0.5.3/Flax 0.10.2 on CUDA 12, which is the
x86-64 compatibility configuration used for our package check. Matching the
recorded GB10 environment instead requires a compatible CUDA 13 JAX runtime
(JAX 0.7.2/Flax 0.10.7); it is not supplied as a private Docker image.

## 3. Simulator assets

Follow the pinned RoboCasa README to initialize its macros and download
kitchen assets:

```bash
python -m robocasa.scripts.setup_macros
python -m robocasa.scripts.download_kitchen_assets
```

These are public simulator resources and are not inside this ZIP. Keep the
asset directory writable: RoboCasa creates and removes temporary object XML
files next to downloaded assets during environment initialization. Training
demonstration datasets are not needed for this inference-only evaluation.

## 4. Policy checkpoint

Download the public RoboCasa checkpoint from
https://huggingface.co/robocasa/robocasa365_checkpoints:

```bash
huggingface-cli download robocasa/robocasa365_checkpoints \
  --include 'pi05_pretrain_human300/multitask_learning/75000/_CHECKPOINT_METADATA' \
  --include 'pi05_pretrain_human300/multitask_learning/75000/assets/*' \
  --include 'pi05_pretrain_human300/multitask_learning/75000/params/**' \
  --local-dir checkpoints
```

Retain the supplied `assets` directory, including the action normalization
statistics. Do not substitute a LIBERO checkpoint or fine-tune a new policy.
OpenPI may also download tokenizer resources on first use; allow this during
initial setup. For a custom cache location, set `OPENPI_DATA_HOME`.

## 5. Evaluation

Return to the main README for server and evaluation commands. Use the same
activated environment and `PYTHONPATH` in both terminals. Run the short
installation check first, then restart the policy server before a full run.
No baseline servers, additional generated candidates, or training jobs are
started by this package.
