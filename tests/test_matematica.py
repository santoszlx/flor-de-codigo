import math
import unittest

import numpy as np

from flor_de_codigo.matematica import (bezier, integrar_curva, mix, normalizar,
                                       rotacao, smoothstep, spike)


class TestMatematica(unittest.TestCase):
    def test_smoothstep_limites_e_meio(self):
        valores = smoothstep(0.0, 1.0, np.array([-1.0, 0.0, 0.5, 1.0, 2.0]))
        np.testing.assert_allclose(valores, [0.0, 0.0, 0.5, 1.0, 1.0])

    def test_smoothstep_invertido(self):
        self.assertAlmostEqual(float(smoothstep(1.0, 0.0, 0.0)), 1.0)
        self.assertAlmostEqual(float(smoothstep(1.0, 0.0, 1.0)), 0.0)

    def test_mix_e_spike(self):
        self.assertEqual(mix(2.0, 4.0, 0.5), 3.0)
        self.assertAlmostEqual(float(spike(0.5, 2)), 0.25)
        self.assertEqual(float(spike(1.5, 8)), 1.0)

    def test_normalizar(self):
        v = normalizar(np.array([[3.0, 4.0, 0.0], [0.0, 0.0, 0.0]]))
        np.testing.assert_allclose(v[0], [0.6, 0.8, 0.0])
        self.assertTrue(np.all(np.isfinite(v)))

    def test_rotacao_gira_x_para_y(self):
        r = rotacao((0, 0, 1), math.pi / 2)
        np.testing.assert_allclose(r @ [1.0, 0.0, 0.0], [0.0, 1.0, 0.0], atol=1e-12)
        np.testing.assert_allclose(r @ r.T, np.eye(3), atol=1e-12)

    def test_bezier_passa_pelas_pontas(self):
        p = [np.array(c, float) for c in ((0, 0, 0), (1, 2, 0), (2, 2, 0), (3, 0, 0))]
        np.testing.assert_allclose(bezier(*p, 0.0), p[0])
        np.testing.assert_allclose(bezier(*p, 1.0), p[3])

    def test_integrar_curva_reta(self):
        r, h = integrar_curva(np.zeros(50), 2.0)
        self.assertAlmostEqual(r[-1], 2.0)
        self.assertAlmostEqual(h[-1], 0.0)
        r, h = integrar_curva(np.full(50, math.pi / 2), 2.0)
        self.assertAlmostEqual(h[-1], 2.0)


if __name__ == "__main__":
    unittest.main()
