import unittest
import numpy as np
from kpe_ac.controller import select_horizon


class ControllerTests(unittest.TestCase):
    def setUp(self):
        self.actions = np.ones((50, 12), dtype=np.float32)
        self.times = 1.0 - np.arange(10, dtype=np.float32) / 10

    def diagnostics(self, energy):
        return {"kpe_vector_correction_profile": energy, "flow_t": self.times}

    def test_constant_velocity_uses_full_chunk(self):
        h, _ = select_horizon(self.actions, self.diagnostics(np.zeros((50, 10))))
        self.assertEqual(h, 50)

    def test_crossing_action_is_not_executed(self):
        energy = np.zeros((50, 10), dtype=np.float32)
        energy[12, -5:] = 1
        h, detail = select_horizon(self.actions, self.diagnostics(energy))
        self.assertEqual(h, 12)
        self.assertIsNone(detail["ccc_revision"])

    def test_consistent_overlap_preserves_candidate(self):
        energy = np.zeros((50, 10), dtype=np.float32)
        h, detail = select_horizon(self.actions, self.diagnostics(energy), self.actions, 10)
        self.assertEqual(h, 50)
        self.assertEqual(detail["overlap"], 40)
        self.assertEqual(detail["ccc_revision"], 0)

    def test_opposite_overlap_shortens_to_minimum(self):
        h, _ = select_horizon(self.actions, self.diagnostics(np.zeros((50, 10))), -self.actions, 10)
        self.assertEqual(h, 5)

    def test_exhausted_previous_chunk_has_no_ccc_discount(self):
        h, detail = select_horizon(self.actions, self.diagnostics(np.zeros((50, 10))), -self.actions, 50)
        self.assertEqual(h, 50)
        self.assertIsNone(detail["ccc_revision"])

    def test_energy_scale_does_not_change_selection(self):
        energy = np.random.default_rng(0).random((50, 10)).astype(np.float32)
        h1, _ = select_horizon(self.actions, self.diagnostics(energy))
        h2, _ = select_horizon(self.actions, self.diagnostics(energy * 16))
        self.assertEqual(h1, h2)

    def test_nonfinite_input_rejected(self):
        energy = np.zeros((50, 10), dtype=np.float32)
        energy[0, 0] = np.nan
        with self.assertRaises(ValueError):
            select_horizon(self.actions, self.diagnostics(energy))


if __name__ == "__main__":
    unittest.main()
