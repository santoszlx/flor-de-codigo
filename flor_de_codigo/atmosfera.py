"""Fumaça rosada e estrelinhas que piscam em volta da flor."""

from __future__ import annotations

from typing import NamedTuple

import numpy as np

from . import cores
from .matematica import TAU, smoothstep


class Fio(NamedTuple):
    x0: float    # posição horizontal (0 = esquerda, 1 = direita)
    amp: float   # quanto ondula para os lados
    freq: float  # quantas ondas cabem na altura do painel
    vel: float   # velocidade da ondulação
    larg: float  # espessura do véu
    fase: float
    peso: float


class Fumaca:
    """Véus de fumaça que sobem e ondulam atrás da flor."""

    def __init__(self, colunas: int, linhas: int, semente: int = 0):
        rng = np.random.default_rng(semente + 11)
        self.X, self.Y = np.meshgrid(np.linspace(0, 1, colunas), np.linspace(0, 1, linhas))
        posicoes = np.concatenate([rng.uniform(0.02, 0.3, 5),
                                   rng.uniform(0.7, 0.98, 5),
                                   rng.uniform(0.3, 0.7, 2)])
        self.fios = [Fio(x0, rng.uniform(0.03, 0.08), rng.uniform(1.2, 2.6),
                         rng.uniform(0.35, 0.8), rng.uniform(0.018, 0.045),
                         rng.uniform(0, TAU), rng.uniform(0.5, 1.0))
                     for x0 in posicoes]

    def campo(self, t: float) -> np.ndarray:
        """Densidade da fumaça (0 a 1) em cada célula da grade."""
        X, Y, total = self.X, self.Y, np.zeros_like(self.X)
        for f in self.fios:
            subida = TAU * f.freq * Y
            onda = f.amp * (np.sin(subida + f.vel * t + f.fase)
                            + 0.5 * np.sin(2.3 * subida - 0.7 * f.vel * t))
            d = np.abs(X - f.x0 - onda)
            veu = np.exp(-(d / f.larg) ** 2)
            borda = np.exp(-((d - f.larg) / (0.3 * f.larg)) ** 2)
            pulso = 0.55 + 0.45 * np.sin(7 * Y - 0.9 * t + f.fase)
            total += f.peso * (0.45 * veu + 0.55 * borda) * pulso
        densidade = np.clip(0.75 * total, 0.0, 1.0) ** 1.6
        return densidade * smoothstep(1.8, 3.8, t)


class Estrelas:
    """Brilhos de quatro pontas que aparecem depois que a flor abre."""

    def __init__(self, largura: int, altura: int, escala: float = 1.0,
                 semente: int = 0, quantidade: int = 24):
        rng = np.random.default_rng(semente + 23)
        self.x = (rng.uniform(0.04, 0.96, quantidade) * largura).astype(int)
        self.y = (rng.uniform(0.04, 0.9, quantidade) * altura).astype(int)
        self.surge = rng.uniform(4.8, 8.0, quantidade)
        self.periodo = rng.uniform(1.1, 2.8, quantidade)
        self.fase = rng.uniform(0, TAU, quantidade)
        tamanhos = rng.uniform(5, 13, quantidade) * escala
        self.sprites = [self._sprite(max(tam, 1.5)) for tam in tamanhos]

    @staticmethod
    def _sprite(tam: float) -> np.ndarray:
        r = int(np.ceil(2 * tam))
        X, Y = np.meshgrid(np.arange(-r, r + 1), np.arange(-r, r + 1))

        def braco(a, b):
            return np.exp(-np.abs(a) / (0.35 * tam)) * np.exp(-(b / 0.8) ** 2)

        miolo = np.exp(-(X**2 + Y**2) / (0.22 * tam) ** 2)
        return braco(X, Y) + braco(Y, X) + miolo

    def desenhar(self, imagem: np.ndarray, t: float) -> None:
        """Soma as estrelas na imagem (altura, largura, 3), no próprio lugar."""
        altura, largura = imagem.shape[:2]
        for i, sprite in enumerate(self.sprites):
            pisca = (0.5 + 0.5 * np.sin(TAU * t / self.periodo[i] + self.fase[i])) ** 3
            k = float(smoothstep(self.surge[i], self.surge[i] + 0.6, t)) * pisca
            if k < 0.02:
                continue
            r = sprite.shape[0] // 2
            y0, y1 = max(self.y[i] - r, 0), min(self.y[i] + r + 1, altura)
            x0, x1 = max(self.x[i] - r, 0), min(self.x[i] + r + 1, largura)
            recorte = sprite[y0 - self.y[i] + r:y1 - self.y[i] + r,
                             x0 - self.x[i] + r:x1 - self.x[i] + r]
            imagem[y0:y1, x0:x1] += 1.4 * k * recorte[..., None] * cores.BRANCO
