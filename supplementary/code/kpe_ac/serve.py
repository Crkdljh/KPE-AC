"""Start one KPE-AC policy server; keep it alive across all 28 tasks."""
import argparse
import dataclasses
import logging
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", type=Path, required=True)
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--seed", type=int, default=0)
    args = parser.parse_args()
    from openpi.training import config
    from openpi.policies import policy_config
    from openpi.serving.websocket_policy_server import WebsocketPolicyServer
    from .policy import KPEPolicy

    cfg = config.get_config("pi05_pretrain_human300")
    # Inference loads normalization statistics from checkpoint/assets, not the
    # original training-machine paths in the upstream dataset configuration.
    cfg = dataclasses.replace(cfg, data=dataclasses.replace(cfg.data, data_dirs=[]))
    pretrained = policy_config.create_trained_policy(cfg, args.checkpoint)
    policy = KPEPolicy(pretrained, seed=args.seed)
    WebsocketPolicyServer(policy, host="127.0.0.1", port=args.port,
                          metadata=policy.metadata).serve_forever()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    main()
