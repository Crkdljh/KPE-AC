"""Expose correction energies through a pinned OpenPI policy's transforms."""
from types import MethodType
import jax
import jax.numpy as jnp
import numpy as np
from openpi.models import model
from openpi.shared import nnx_utils
from openpi_client.base_policy import BasePolicy
from .flow import sample_with_correction


class KPEPolicy(BasePolicy):
    def __init__(self, pretrained_policy, seed=0):
        if pretrained_policy._is_pytorch_model:
            raise ValueError("This release uses the JAX RoboCasa checkpoint")
        self._input = pretrained_policy._input_transform
        self._output = pretrained_policy._output_transform
        self._metadata = pretrained_policy.metadata
        self._rng = jax.random.key(seed)
        sampler = MethodType(sample_with_correction, pretrained_policy._model)
        self._sample = nnx_utils.module_jit(sampler)

    def infer(self, obs):
        inputs = self._input(jax.tree.map(lambda value: value, obs))
        inputs = jax.tree.map(lambda value: jnp.asarray(value)[None, ...], inputs)
        self._rng, sample_rng = jax.random.split(self._rng)
        # The sampler's default ten steps remains a static JIT shape.
        sampled = self._sample(sample_rng, model.Observation.from_dict(inputs),
                               diagnostic_action_dim=12)
        sampled = jax.tree.map(lambda value: np.asarray(value[0]), sampled)
        # Keep diagnostics separate: upstream RobocasaOutputs returns actions only.
        output = self._output({"state": np.asarray(inputs["state"][0]),
                               "actions": sampled["actions"]})
        output["diagnostics"] = sampled["diagnostics"]
        return output

    @property
    def metadata(self):
        return self._metadata
