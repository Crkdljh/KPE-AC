"""Evaluate only KPE-AC on the 28-task RoboCasa protocol."""
import argparse
from collections import deque
import csv
import json
from pathlib import Path
import numpy as np
from .controller import select_horizon

ROOT = Path(__file__).resolve().parents[2]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path, default=ROOT / "configs/robocasa_ours.json")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--task", help="Single-task smoke test; omit for the full evaluation")
    parser.add_argument("--episodes", type=int, help="Smoke-test override; full protocol uses 50")
    parser.add_argument("--max-steps", type=int, help="Smoke-test cap; omit for benchmark results")
    args = parser.parse_args()
    cfg = json.loads(args.config.read_text())
    if (cfg["prediction_horizon"], cfg["denoising_steps"], cfg["late_intervals"],
            cfg["active_action_dimensions"]) != (50, 10, 5, 12):
        parser.error("This release implements H=50, ten flow steps, Late-5, and 12 active dimensions")
    tasks = cfg["tasks"]
    if args.task:
        tasks = [task for task in tasks if task["name"] == args.task]
        if not tasks:
            parser.error("Task is not in the released protocol")
    episodes = args.episodes if args.episodes is not None else cfg["episodes_per_task"]
    if episodes < 1 or (args.max_steps is not None and args.max_steps < 1):
        parser.error("Episodes and max-steps must be positive")
    # A fresh directory prevents accidental mixing of full and partial evaluations.
    args.output.mkdir(parents=True, exist_ok=False)
    effective = dict(cfg, tasks=tasks, episodes_per_task=episodes,
                     smoke_max_steps=args.max_steps)
    (args.output / "config.json").write_text(json.dumps(effective, indent=2) + "\n")

    import gymnasium as gym
    import robocasa  # Registers robocasa/<task> environments.
    from robocasa.utils.dataset_registry_utils import get_task_horizon
    from robocasa.utils.env_utils import convert_action
    from openpi_client import image_tools
    from openpi_client.websocket_client_policy import WebsocketClientPolicy

    np.random.seed(cfg["environment_seed"])
    fields = ["task", "group", "split", "episode", "seed", "success",
              "environment_steps", "policy_queries"]
    with (args.output / "episodes.csv").open("w", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields)
        writer.writeheader()
        for task in tasks:
            # The original evaluator reconnects per task; the server RNG persists.
            client = WebsocketClientPolicy(args.host, args.port)
            env = gym.make("robocasa/" + task["name"], split=task["split"],
                           seed=cfg["environment_seed"])
            horizon = get_task_horizon(task["name"])
            if args.max_steps is not None:
                horizon = min(horizon, args.max_steps)
            try:
                for episode in range(episodes):
                    obs, _ = env.reset()
                    prompt = obs["annotation.human.task_description"]
                    plan = deque()
                    previous = previous_horizon = None
                    queries = 0
                    success = False
                    decisions = []
                    for step in range(horizon):
                        # Same camera keys and preprocessing as the original evaluator.
                        images = {}
                        for key, camera in [("image", "agentview_left"),
                                            ("wrist_image", "eye_in_hand"),
                                            ("right_image", "agentview_right")]:
                            frame = np.ascontiguousarray(obs["video.robot0_" + camera])
                            images["observation/" + key] = image_tools.convert_to_uint8(
                                image_tools.resize_with_pad(frame, cfg["image_size"], cfg["image_size"]))
                        if not plan:
                            state = np.concatenate([obs["state." + key] for key in [
                                "end_effector_position_relative", "end_effector_rotation_relative",
                                "base_position", "base_rotation", "gripper_qpos"]], axis=0)
                            result = client.infer(dict(images, **{"observation/state": state, "prompt": prompt}))
                            actions = result["actions"]
                            selected, decision = select_horizon(actions, result["diagnostics"],
                                previous, previous_horizon, cfg["minimum_horizon"], cfg["maximum_horizon"])
                            decisions.append(dict(decision, environment_step=step))
                            plan.extend(actions[:selected])
                            previous = np.asarray(actions, dtype=np.float32)
                            previous_horizon = selected
                            queries += 1
                        obs, _, _, _, info = env.step(convert_action(plan.popleft()))
                        success = bool(info["success"])
                        # Preserve the recorded evaluator's render call; video storage is omitted.
                        env.render()
                        if success:
                            break
                    row = dict(task=task["name"], group=task["group"], split=task["split"],
                               episode=episode, seed=cfg["environment_seed"], success=int(success),
                               environment_steps=step + 1, policy_queries=queries)
                    writer.writerow(row)
                    handle.flush()
                    with (args.output / "decisions.jsonl").open("a") as log:
                        for decision in decisions:
                            log.write(json.dumps(dict(decision, task=task["name"], episode=episode)) + "\n")
                    print(json.dumps(row), flush=True)
            finally:
                env.close()


if __name__ == "__main__":
    main()
