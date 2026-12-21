import unittest

import numpy as np

from flor_de_codigo.buque import Buque
from flor_de_codigo.geometria import Folha, Haste, Lirio, Nuvem


def lirio(**extra):
    dados = dict(centro=(0, 0, 0), eixo=(0, 1, 0), comprimento=2.0, giro=0.0,
                 surge=0.0, abre=(1.0, 2.0), pinta=(1.0, 2.0))
    dados.update(extra)
    return Lirio(**dados)


def distancia_do_eixo(pos):
    return np.hypot(pos[..., 0], pos[..., 2])


class TestLirio(unittest.TestCase):
    def test_botao_fechado_fica_perto_do_eixo(self):
        flor = lirio()
        fechada = flor.petala(0, bloom=0.0, tamanho=1.0)
        aberta = flor.petala(0, bloom=1.0, tamanho=1.0)
        self.assertLess(distancia_do_eixo(fechada).max(), distancia_do_eixo(aberta).max() * 0.6)

    def test_ponta_da_petala_aberta_curva_para_baixo(self):
        aberta = lirio().petala(0, bloom=1.0, tamanho=1.0)
        meio = aberta[:, aberta.shape[1] // 2]
        self.assertLess(meio[-1, 1], meio[:, 1].max())

    def test_nao_aparece_antes_de_surgir(self):
        self.assertEqual(len(lirio(surge=3.0).nuvem(1.0)), 0)

    def test_nuvem_tem_campos_do_mesmo_tamanho(self):
        nuvem = lirio().nuvem(2.5)
        self.assertGreater(len(nuvem), 1000)
        for campo in (nuvem.normal, nuvem.cor, nuvem.brilho):
            self.assertEqual(campo.shape, nuvem.pos.shape)


class TestOutrasPartes(unittest.TestCase):
    def test_haste_cresce_de_baixo_para_cima(self):
        haste = Haste(((0, 0, 0), (0, 1, 0), (0, 2, 0), (0, 3, 0)), 0.1, (0.0, 1.0))
        metade, inteira = haste.nuvem(0.5), haste.nuvem(1.0)
        self.assertLess(metade.pos[:, 1].max(), inteira.pos[:, 1].max())
        self.assertAlmostEqual(inteira.pos[:, 1].max(), 3.0, delta=0.15)

    def test_folha_vazia_antes_de_crescer(self):
        folha = Folha((0, 0, 0), 0.0, 1.2, 1.0, 2.0, 0.2, (1.0, 2.0))
        self.assertEqual(len(folha.nuvem(0.5)), 0)
        self.assertGreater(len(folha.nuvem(2.0)), 0)

    def test_juntar_nuvens(self):
        a = Nuvem.vazia()
        b = lirio().nuvem(2.5)
        self.assertEqual(len(Nuvem.juntar([a, b, a])), len(b))
        self.assertEqual(len(Nuvem.juntar([])), 0)

    def test_buque_cresce_com_o_tempo(self):
        buque = Buque()
        self.assertEqual(len(buque.nuvem(0.0)), 0)
        self.assertLess(len(buque.nuvem(1.0)), len(buque.nuvem(8.0)))


if __name__ == "__main__":
    unittest.main()
