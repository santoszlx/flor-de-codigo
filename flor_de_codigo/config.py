"""Tamanhos, tempos e escolhas gerais do vídeo, reunidos num lugar só."""

from __future__ import annotations

from dataclasses import dataclass, replace

# Linha do tempo, em segundos.
INTRO = 7.5          # a flor termina de abrir; daqui em diante é o loop
LOOP = 7.5           # duração de um balanço completo
BALANCO_GRAUS = 8.0  # quanto a flor gira de um lado para o outro
ROLAGEM_GRAUS = 2.5  # inclinação lateral durante o balanço


@dataclass(frozen=True)
class Config:
    """Formato do vídeo. Os valores padrão geram 1080 x 1920 a 30 fps."""

    largura: int = 1080
    altura: int = 1920
    altura_arte: int = 1184  # painel de cima; o resto fica para o código
    celula_l: int = 6        # largura de cada caractere da flor, em pixels
    celula_a: int = 8        # altura de cada caractere da flor, em pixels
    fps: int = 30
    duracao: float = 15.0
    titulo: str = "github.com/santoszlx/flor-de-codigo"
    semente: int = 7
    escala: float = 1.0

    @property
    def colunas(self) -> int:
        return self.largura // self.celula_l

    @property
    def linhas(self) -> int:
        return self.altura_arte // self.celula_a

    @property
    def altura_codigo(self) -> int:
        return self.altura - self.altura_arte

    @property
    def quadros(self) -> int:
        return round(self.duracao * self.fps)

    def escalada(self, fator: float) -> "Config":
        """Mesma composição em outro tamanho (prévias rápidas e testes)."""
        if fator == 1.0:
            return self
        celula_l = max(2, round(self.celula_l * fator))
        celula_a = max(2, round(self.celula_a * fator))
        altura = 2 * round(self.altura * fator / 2)
        altura_arte = round(self.altura_arte * fator / celula_a) * celula_a
        return replace(
            self,
            largura=2 * round(self.largura * fator / 2),
            altura=altura,
            altura_arte=min(altura_arte, altura - 8),
            celula_l=celula_l,
            celula_a=celula_a,
            escala=self.escala * fator,
        )
