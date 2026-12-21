"""Formas 3D do buquê (pétalas, estames, hastes e folhas) como nuvens de pontos."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from . import cores
from .config import INTRO
from .matematica import (TAU, base_ortonormal, bezier, bezier_tangente,
                         integrar_curva, mix, normalizar, smoothstep, spike)

FRENTE = np.array([0.0, 0.0, 1.0])
CIMA = np.array([0.0, 1.0, 0.0])


@dataclass
class Nuvem:
    """Pontos prontos para desenhar: posição, normal, cor e luz própria."""

    pos: np.ndarray     # (n, 3)
    normal: np.ndarray  # (n, 3)
    cor: np.ndarray     # (n, 3) cor da superfície, antes da iluminação
    brilho: np.ndarray  # (n, 3) luz emitida, somada depois da iluminação

    def __len__(self) -> int:
        return self.pos.shape[0]

    @classmethod
    def vazia(cls) -> "Nuvem":
        zero = np.zeros((0, 3))
        return cls(zero, zero, zero, zero)

    @classmethod
    def juntar(cls, nuvens) -> "Nuvem":
        nuvens = [n for n in nuvens if len(n)]
        if not nuvens:
            return cls.vazia()
        campos = ("pos", "normal", "cor", "brilho")
        return cls(*(np.concatenate([getattr(n, c) for n in nuvens]) for c in campos))


def superficie(pos, cor, brilho, mascara) -> Nuvem:
    """Transforma uma grade (u, v) de pontos em nuvem, com as normais calculadas."""
    normal = normalizar(np.cross(np.gradient(pos, axis=0), np.gradient(pos, axis=1)))
    cor = np.broadcast_to(cor, pos.shape)
    brilho = np.broadcast_to(brilho, pos.shape)
    return Nuvem(pos[mascara], normal[mascara], cor[mascara], brilho[mascara])


def _grade(nu: int, nv: int):
    """Coordenadas (u, v): u de 0 a 1 no comprimento, v de -1 a 1 na largura."""
    return np.meshgrid(np.linspace(0, 1, nu), np.linspace(-1, 1, nv), indexing="ij")


@dataclass
class Folha:
    """Folha comprida e estreita que nasce num ponto e cresce com o tempo."""

    base: tuple
    direcao: float      # para onde aponta, em volta do eixo vertical (rad)
    elevacao: float     # inclinação na base (rad); perto de 90° é quase em pé
    queda: float        # quanto a ponta verga com o próprio peso (rad)
    comprimento: float
    largura: float
    cresce: tuple       # (início, fim) do crescimento, em segundos
    fase: float = 0.0   # defasagem do balanço com o vento

    def __post_init__(self):
        self.base = np.asarray(self.base, dtype=np.float64)
        self.u, self.v = _grade(max(60, int(70 * self.comprimento)), 14)
        perfil = self.u**0.35 * (1 - self.u) ** 0.9
        self.perfil = perfil / perfil.max()
        self.cor = cores.cor_folha(self.u, self.v)

    def nuvem(self, t) -> Nuvem:
        """Folha que sobe, verga com o peso e balança com o vento."""
        g = float(smoothstep(*self.cresce, t))
        if g < 0.01:
            return Nuvem.vazia()
        u, v = self.u, self.v
        vento = 0.05 * np.sin(1.3 * t + self.fase) * u[:, 0]
        curva = mix(0.35, 1.0, g) * self.queda * u[:, 0] ** 2
        angulo = self.elevacao - curva + vento
        r, h = integrar_curva(angulo, self.comprimento * g)
        fora = np.array([np.cos(self.direcao), 0.0, np.sin(self.direcao)])
        lado = np.array([-np.sin(self.direcao), 0.0, np.cos(self.direcao)])
        dentro = -np.sin(angulo)[:, None] * fora + np.cos(angulo)[:, None] * CIMA
        w = self.largura * np.sqrt(g) * self.perfil
        pos = (self.base + r[:, None, None] * fora + h[:, None, None] * CIMA
               + (v * w)[..., None] * lado
               + (0.3 * np.abs(v) * w)[..., None] * dentro[:, None])
        ponta = np.exp(-((u - 1) / 0.08) ** 2) * (1 - g)
        brilho = (1.2 * ponta)[..., None] * cores.FOLHA_CLARA
        return superficie(pos, self.cor, brilho, np.ones(u.shape, dtype=bool))


@dataclass
class Haste:
    """Caule em forma de tubo ao longo de uma curva de Bézier."""

    pontos: tuple
    raio: float
    cresce: tuple
    ns: int = 220
    na: int = 9

    def __post_init__(self):
        self.pontos = tuple(np.asarray(p, dtype=np.float64) for p in self.pontos)

    def ponto(self, s) -> np.ndarray:
        return bezier(*self.pontos, s)

    def nuvem(self, t) -> Nuvem:
        """Tubo que vai sendo desenhado de baixo para cima."""
        g = float(smoothstep(*self.cresce, t))
        if g < 0.01:
            return Nuvem.vazia()
        s = np.linspace(0, g, self.ns)
        centro = bezier(*self.pontos, s)
        tangente = normalizar(bezier_tangente(*self.pontos, s))
        n1 = normalizar(np.cross(tangente, FRENTE))
        n2 = np.cross(tangente, n1)
        ang = np.linspace(0, TAU, self.na, endpoint=False)[None, :, None]
        normal = np.cos(ang) * n1[:, None] + np.sin(ang) * n2[:, None]
        raio = self.raio * (1 - 0.3 * s)[:, None, None]
        pos = centro[:, None] + raio * normal
        ponta = np.exp(-((s - g) / 0.025) ** 2) * (g < 0.999)
        brilho = np.broadcast_to((0.9 * ponta)[:, None, None] * cores.FOLHA_CLARA, pos.shape)
        cor = np.broadcast_to(cores.HASTE, pos.shape)
        return Nuvem(pos.reshape(-1, 3), normal.reshape(-1, 3),
                     cor.reshape(-1, 3), brilho.reshape(-1, 3))


@dataclass
class Lirio:
    """Lírio de seis pétalas que nasce botão, abre e ganha cor."""

    centro: tuple
    eixo: tuple          # para onde a flor olha
    comprimento: float   # tamanho de uma pétala
    giro: float          # rotação das pétalas em volta do eixo (rad)
    surge: float         # quando o botão aparece
    abre: tuple          # (início, fim) do desabrochar
    pinta: tuple         # (início, fim) da cor correndo pela pétala
    abertura: float = 1.0  # 1 abre por completo; perto de 0 continua botão
    semente: int = 0

    def __post_init__(self):
        self.centro = np.asarray(self.centro, dtype=np.float64)
        self.eixo = normalizar(self.eixo)
        self.e1, self.e2 = base_ortonormal(self.eixo)
        self.u, self.v = _grade(150, 64)
        perfil = self.u**0.55 * (1 - self.u) ** 0.85
        self.perfil = perfil / perfil.max()
        rng = np.random.default_rng(self.semente)
        self.cores = [cores.cor_petala(self.u, self.v,
                                       cores.mapa_de_pintas(self.u, self.v, rng))
                      for _ in range(6)]
        esfera = normalizar(rng.normal(size=(140, 3)))
        self.antera = esfera * rng.uniform(0.3, 1.0, (140, 1)) ** (1 / 3)

    def estado(self, t):
        """(tamanho, abertura, até onde a cor chegou, brilho de botão novo)."""
        tamanho = float(smoothstep(self.surge, self.surge + 1.4, t))
        bloom = self.abertura * float(smoothstep(*self.abre, t))
        tinta = float(mix(-0.15, 1.25, smoothstep(*self.pinta, t)))
        jovem = float(1 - smoothstep(self.surge + 0.6, self.pinta[0] + 0.5, t))
        return tamanho, bloom, tinta, jovem

    def petala(self, k, bloom, tamanho):
        """Pontos 3D de uma pétala: nasce no centro e a ponta curva para fora."""
        u, v = self.u, self.v
        interna = k % 2
        fase = self.giro + k * TAU / 6
        L = self.comprimento * tamanho * (0.93 if interna else 1.0)
        largura = (0.33 if interna else 0.26) * mix(0.72, 1.0, bloom)
        w = L * largura * self.perfil
        fechada = np.radians(80 + 24 * u[:, 0] ** 1.5)
        aberta = np.radians(50 + 6 * interna - 110 * u[:, 0] ** 1.4)
        angulo = mix(fechada, aberta, bloom)
        r, h = integrar_curva(angulo, L)
        radial = np.cos(fase) * self.e1 + np.sin(fase) * self.e2
        lado = np.cos(fase) * self.e2 - np.sin(fase) * self.e1
        dentro = (-np.sin(angulo)[:, None] * radial
                  + np.cos(angulo)[:, None] * self.eixo)
        concha = mix(1.15, 0.35, bloom) * v**2 * w
        babado = 0.06 * bloom * w * np.sin(11 * u + 2 * k) * np.abs(v) ** 3
        return (self.centro
                + (r[:, None, None] + 0.05 * L) * radial
                + h[:, None, None] * self.eixo
                + (v * w)[..., None] * lado
                + (concha + babado)[..., None] * dentro[:, None])

    def nuvem(self, t) -> Nuvem:
        """Pétalas com contorno, cor que corre da base à ponta e brilho no loop."""
        tamanho, bloom, tinta, jovem = self.estado(t)
        if tamanho < 0.02:
            return Nuvem.vazia()
        u, a = self.u, np.abs(self.v)
        pintada = 1 - smoothstep(tinta - 0.06, tinta, u)
        contorno = np.maximum(smoothstep(0.8, 0.96, a), smoothstep(0.93, 1.0, u))
        cabeca = np.exp(-((u - tinta) / 0.05) ** 2) * (tinta < 1.1)
        visivel = ((pintada > 0.02) | (jovem > 0.2)
                   | ((contorno > 0.3) & (u < tinta + 0.45)))
        loop = smoothstep(INTRO - 0.5, INTRO + 1.0, t)
        base = mix(0.6 * cores.CONTORNO, cores.BOTAO_JOVEM, jovem)
        partes = []
        for k in range(6):
            cor = mix(base, self.cores[k], pintada[..., None])
            onda = spike(0.5 + 0.5 * np.cos(TAU * (1.4 * u - (t - INTRO) / 2.5) + k), 10)
            brilho = (cabeca[..., None] * cores.CABECA
                      + (contorno * (0.15 + 0.35 * (1 - pintada)))[..., None] * cores.CONTORNO
                      + 0.5 * jovem * cores.BOTAO_JOVEM
                      + (0.3 * loop * onda * pintada)[..., None] * cores.PETALA_CLARA)
            partes.append(superficie(self.petala(k, bloom, tamanho), cor, brilho, visivel))
        partes.append(self.estames(bloom, tamanho))
        return Nuvem.juntar(partes)

    def estames(self, bloom, tamanho) -> Nuvem:
        """Seis filetes com anteras na ponta e o pistilo no meio."""
        f = float(smoothstep(0.35, 0.85, bloom)) * tamanho
        if f < 0.02:
            return Nuvem.vazia()
        L = self.comprimento * f
        s = np.linspace(0, 1, 90)[:, None]
        pos, cor, brilho = [], [], []
        for k in range(6):
            fase = self.giro + (k + 0.5) * TAU / 6
            radial = np.cos(fase) * self.e1 + np.sin(fase) * self.e2
            lado = np.cos(fase) * self.e2 - np.sin(fase) * self.e1
            inclina = np.radians(16 + 24 * s)
            fio = self.centro + 0.6 * L * s * (np.cos(inclina) * self.eixo + np.sin(inclina) * radial)
            a = self.antera
            antera = fio[-1] + 0.085 * L * a[:, :1] * lado + 0.03 * L * (a[:, 1:2] * self.eixo + a[:, 2:] * radial)
            pos += [fio, antera]
            cor += [np.broadcast_to(cores.FILETE, fio.shape), np.broadcast_to(cores.ANTERA, antera.shape)]
            brilho += [np.zeros_like(fio), np.broadcast_to(0.25 * cores.ANTERA, antera.shape)]
        pistilo = self.centro + 0.68 * L * s * self.eixo + 0.05 * L * s**2 * self.e1
        estigma = pistilo[-1] + 0.04 * L * self.antera
        pos += [pistilo, estigma]
        cor += [np.broadcast_to(cores.FILETE, pistilo.shape), np.broadcast_to(cores.GARGANTA_VERDE, estigma.shape)]
        brilho += [np.zeros_like(pistilo), np.broadcast_to(0.2 * cores.GARGANTA_VERDE, estigma.shape)]
        pos = np.concatenate(pos)
        return Nuvem(pos, np.broadcast_to(FRENTE, pos.shape), np.concatenate(cor), np.concatenate(brilho))
