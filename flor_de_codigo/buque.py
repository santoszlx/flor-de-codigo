"""O arranjo: onde fica cada haste, folha e lírio, e quando cada um aparece."""

from __future__ import annotations

import numpy as np

from .geometria import Folha, Haste, Lirio, Nuvem
from .matematica import TAU, normalizar


def _pedunculo(inicio, centro, eixo, curva):
    """Pontos de Bézier de um cabinho que sai da haste e termina na flor."""
    inicio = np.asarray(inicio, dtype=np.float64)
    centro = np.asarray(centro, dtype=np.float64)
    eixo = normalizar(eixo)
    return inicio, inicio + np.asarray(curva), centro - 0.9 * eixo, centro - 0.05 * eixo


class Buque:
    """Três lírios numa haste, com folhas em volta e capim na base."""

    def __init__(self, semente: int = 7):
        rng = np.random.default_rng(semente)
        principal = Haste(((0.0, -1.2, 0.0), (0.25, 2.2, 0.1),
                           (-0.35, 4.8, 0.0), (0.0, 7.0, 0.3)), 0.09, (0.2, 2.5))

        topo = Lirio(centro=(0.02, 7.08, 0.36), eixo=(0.08, 0.5, 0.86),
                     comprimento=2.9, giro=0.45, surge=2.1,
                     abre=(3.6, 6.6), pinta=(4.0, 7.0), semente=semente + 1)

        centro_b, eixo_b = (-2.0, 5.0, 0.7), (-0.8, 0.42, 0.55)
        lateral = Lirio(centro=centro_b, eixo=eixo_b, comprimento=2.7, giro=1.1,
                        surge=2.0, abre=(4.2, 7.1), pinta=(4.6, 7.5),
                        semente=semente + 2)
        cabinho_b = Haste(_pedunculo(principal.ponto(0.5), centro_b, eixo_b,
                                     (-0.45, 0.6, 0.2)), 0.06, (1.2, 2.3))

        centro_c, eixo_c = (2.7, 5.3, 0.4), (0.6, 0.78, 0.15)
        botao = Lirio(centro=centro_c, eixo=eixo_c, comprimento=2.4, giro=0.2,
                      surge=2.3, abre=(5.0, 7.0), pinta=(5.0, 7.3),
                      abertura=0.06, semente=semente + 3)
        cabinho_c = Haste(_pedunculo(principal.ponto(0.6), centro_c, eixo_c,
                                     (0.6, 0.4, 0.1)), 0.055, (1.5, 2.5))

        capim = [
            Folha(base=(rng.uniform(-0.25, 0.25), -1.2, rng.uniform(-0.25, 0.25)),
                  direcao=TAU * i / 9 + rng.uniform(-0.3, 0.3),
                  elevacao=rng.uniform(1.2, 1.45), queda=rng.uniform(0.6, 1.6),
                  comprimento=rng.uniform(2.6, 4.4), largura=rng.uniform(0.13, 0.22),
                  cresce=(0.05 + 0.13 * i, 1.4 + 0.13 * i), fase=rng.uniform(0, TAU))
            for i in range(9)
        ]
        folhas = [
            Folha(base=principal.ponto(s), direcao=2.4 * i + 0.5,
                  elevacao=rng.uniform(0.85, 1.15), queda=rng.uniform(1.0, 1.7),
                  comprimento=rng.uniform(1.4, 2.3), largura=rng.uniform(0.15, 0.21),
                  cresce=(0.3 + 2.2 * s, 1.5 + 2.2 * s), fase=rng.uniform(0, TAU))
            for i, s in enumerate(0.16 + 0.075 * np.arange(8))
        ]

        self.partes = [principal, cabinho_b, cabinho_c, *capim, *folhas,
                       lateral, botao, topo]

    def nuvem(self, t: float) -> Nuvem:
        return Nuvem.juntar([parte.nuvem(t) for parte in self.partes])
