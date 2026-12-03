"""Validate and aggregate the released Ours episode results (standard library only)."""
import argparse
from collections import defaultdict
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def aggregate(csv_path, config_path, allow_partial=False):
    cfg = json.loads(Path(config_path).read_text())
    tasks = {task["name"]: task for task in cfg["tasks"]}
    with Path(csv_path).open(newline="") as handle:
        rows = list(csv.DictReader(handle))
    if not rows:
        raise ValueError("No episode records")
    seen = set()
    groups = defaultdict(list)
    for row in rows:
        task = tasks[row["task"]]
        episode = int(row["episode"])
        key = (row["task"], episode)
        if key in seen:
            raise ValueError("Duplicate task/episode: %r" % (key,))
        seen.add(key)
        if row["group"] != task["group"] or row["split"] != task["split"]:
            raise ValueError("Task group/split does not match the protocol")
        if int(row["seed"]) != cfg["environment_seed"] or row["success"] not in ("0", "1"):
            raise ValueError("Invalid seed or outcome")
        if not 0 <= episode < cfg["episodes_per_task"]:
            raise ValueError("Episode index is outside the protocol")
        if not 0 < int(row["policy_queries"]) <= int(row["environment_steps"]):
            raise ValueError("Invalid query/step counts")
        groups[task["group"]].append(row)
    expected = {(task, ep) for task in tasks for ep in range(cfg["episodes_per_task"])}
    if not allow_partial and seen != expected:
        raise ValueError("Incomplete evaluation: use --allow-partial only for smoke tests")

    def summarize(items):
        successes = sum(int(row["success"]) for row in items)
        queries = sum(int(row["policy_queries"]) for row in items)
        steps = sum(int(row["environment_steps"]) for row in items)
        return dict(episodes=len(items), successes=successes,
                    success_rate_pct=100 * successes / len(items),
                    policy_queries=queries, environment_steps=steps,
                    generated_chunks_per_100_steps=100 * queries / steps)
    return {"method": "KPE-AC", "complete": seen == expected,
            "groups": {name: summarize(items) for name, items in groups.items()},
            "overall": summarize(rows)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--episodes", type=Path, default=ROOT / "results/robocasa_ours_episodes.csv")
    parser.add_argument("--config", type=Path, default=ROOT / "configs/robocasa_ours.json")
    parser.add_argument("--output", type=Path)
    parser.add_argument("--allow-partial", action="store_true")
    args = parser.parse_args()
    result = aggregate(args.episodes, args.config, args.allow_partial)
    text = json.dumps(result, indent=2) + "\n"
    print(text, end="")
    if args.output:
        args.output.write_text(text)


if __name__ == "__main__":
    main()
