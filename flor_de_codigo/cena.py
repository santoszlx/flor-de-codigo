"""Junta o buquê, a fumaça, as estrelas e o painel de código num quadro."""

from __future__ import annotations

import numpy as np

from . import cores
from .atmosfera import Estrelas, Fumaca
from .buque import Buque
from .config import BALANCO_GRAUS, INTRO, LOOP, ROLAGEM_GRAUS, Config
from .matematica import TAU, rotacao, smoothstep
from .painel_codigo import PainelDeCodigo
from .raster import Atlas, Camera, Grade, ampliar, desfocar, iluminar, vinheta

OLHO = (0.0, 4.3, 15.5)
ALVO = (0.0, 4.4, 0.0)
CAMPO_GRAUS = 40.0
PIVO = np.array([0.0, 2.0, 0.0])  # ponto em volta do qual a flor balança


class Cena:
    """Tudo o que é preciso para desenhar qualquer instante do vídeo."""

    def __init__(self, config: Config | None = None):
        self.cfg = c = config or Config()
        self.largura_arte = c.colunas * c.celula_l
        self.altura_arte = c.linhas * c.celula_a
        self.camera = Camera(self.largura_arte, self.altura_arte, OLHO, ALVO, CAMPO_GRAUS)
        self.buque = Buque(c.semente)
        self.grade = Grade(c.colunas, c.linhas, c.celula_l, c.celula_a)
        self.atlas = Atlas(c.celula_l, c.celula_a)
        self.fumaca = Fumaca(c.colunas, c.linhas, c.semente)
        self.estrelas = Estrelas(self.largura_arte, self.altura_arte, c.escala, c.semente)
        self.painel = PainelDeCodigo(c)
        self.vinheta = vinheta(self.altura_arte, self.largura_arte)

    def balanco(self, t: float) -> np.ndarray:
        """Giro lento durante o crescimento e balanço suave depois que a flor abre."""
        fase = TAU * (t - INTRO) / LOOP
        entra = float(smoothstep(INTRO - 1.5, INTRO + 1.0, t))
        giro = (np.radians(-12) * (1 - float(smoothstep(0, INTRO, t)))
                + np.radians(BALANCO_GRAUS) * entra * np.sin(fase))
        rolagem = np.radians(ROLAGEM_GRAUS) * entra * np.sin(fase + 0.9)
        return rotacao((0, 0, 1), rolagem) @ rotacao((0, 1, 0), giro)

    def _ampliar(self, img):
        return ampliar(img, self.largura_arte, self.altura_arte)

    def render_arte(self, t: float) -> np.ndarray:
        """Painel de cima: a flor feita de caracteres, valores de 0 a 1."""
        nuvem = self.buque.nuvem(t)
        giro = self.balanco(t)
        pos = (nuvem.pos - PIVO) @ giro.T + PIVO
        cor = iluminar(pos, nuvem.normal @ giro.T, nuvem.cor,
                       nuvem.brilho, self.camera.olho)
        celula, cobertura = self.grade.rasterizar(*self.camera.projetar(pos), cor)
        fumaca = self.fumaca.campo(t)[..., None] * cores.FUMACA
        luz = celula + 0.6 * fumaca * (1 - cobertura)[..., None]
        nivel = np.clip(0.15 * cobertura + luz.mean(axis=-1), 0, 1)
        arte = (2.0 * self.atlas.compor(luz, nivel)
                + 0.45 * self._ampliar(desfocar(luz, 0.8))
                + 0.4 * self._ampliar(desfocar(luz + fumaca, 4.0)))
        self.estrelas.desenhar(arte, t)
        arte *= self.vinheta[..., None] * float(smoothstep(0.0, 0.4, t))
        return 1.0 - np.exp(-1.2 * arte)

    def quadro(self, t: float) -> np.ndarray:
        """Quadro completo (altura, largura, 3) em uint8."""
        c = self.cfg
        topo = np.zeros((c.altura_arte, c.largura, 3), dtype=np.uint8)
        arte = np.clip(self.render_arte(t), 0.0, 1.0)
        topo[:self.altura_arte, :self.largura_arte] = (arte * 255 + 0.5).astype(np.uint8)
        return np.vstack([topo, self.painel.desenhar(t)])
