import unittest

import numpy as np

from flor_de_codigo.cena import Cena
from flor_de_codigo.config import Config


class TestCena(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.config = Config().escalada(0.25)
        cls.cena = Cena(cls.config)

    def test_quadro_tem_o_formato_do_video(self):
        quadro = self.cena.quadro(5.0)
        self.assertEqual(quadro.shape, (self.config.altura, self.config.largura, 3))
        self.assertEqual(quadro.dtype, np.uint8)

    def test_comeca_preto(self):
        arte = self.cena.quadro(0.0)[:self.config.altura_arte]
        self.assertEqual(arte.max(), 0)

    def test_flor_aberta_e_rosa(self):
        arte = self.cena.quadro(10.0)[:self.config.altura_arte].astype(float)
        vermelho, verde = arte[..., 0].mean(), arte[..., 1].mean()
        self.assertGreater(arte.mean(), 5)
        self.assertGreater(vermelho, verde)

    def test_balanco_e_rotacao_valida(self):
        for t in (0.0, 7.5, 12.0):
            giro = self.cena.balanco(t)
            np.testing.assert_allclose(giro @ giro.T, np.eye(3), atol=1e-9)


class TestConfig(unittest.TestCase):
    def test_escalada_mantem_tamanhos_pares(self):
        config = Config().escalada(0.5)
        self.assertEqual(config.largura % 2, 0)
        self.assertEqual(config.altura % 2, 0)
        self.assertEqual(config.altura_arte % config.celula_a, 0)
        self.assertEqual(Config().quadros, 450)


if __name__ == "__main__":
    unittest.main()
