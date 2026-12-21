"""Paleta e texturas de cor das pétalas, folhas e hastes."""

from __future__ import annotations

import numpy as np

from .matematica import mix, smoothstep


def rgb(hexa: str) -> np.ndarray:
    """'#rrggbb' -> vetor de cor com valores entre 0 e 1."""
    hexa = hexa.lstrip("#")
    return np.array([int(hexa[i:i + 2], 16) / 255 for i in (0, 2, 4)])


PETALA_CLARA = rgb("#fbe1ee")
PETALA_ROSA = rgb("#f075a8")
PETALA_FUNDA = rgb("#c4286c")
PINTA = rgb("#5e0827")
NERVURA = rgb("#ffd6e7")
GARGANTA = rgb("#f1efcb")
GARGANTA_VERDE = rgb("#a9d98b")
CONTORNO = rgb("#fff0f7")
CABECA = rgb("#ffc2dc")
BOTAO_JOVEM = rgb("#f3fff0")

FOLHA_ESCURA = rgb("#2c6a36")
FOLHA = rgb("#5ea957")
FOLHA_CLARA = rgb("#b7e394")
HASTE = rgb("#4d9a4c")

FILETE = rgb("#eaf3d2")
ANTERA = rgb("#c55620")

FUMACA = rgb("#a05a7c")
BRANCO = rgb("#ffffff")


def tingir(cor, alvo, peso):
    """Puxa `cor` na direção de `alvo`; peso 0 não muda nada, 1 troca toda."""
    return mix(cor, alvo, np.asarray(peso)[..., None])


def cor_petala(u, v, pintas):
    """Cor de cada ponto (u, v) da pétala: u vai da base à ponta, v de borda a borda."""
    a = np.abs(v)
    miolo = (1 - a**1.6) * smoothstep(0.08, 0.45, u)
    miolo = miolo * (1 - 0.35 * smoothstep(0.75, 1.0, u))
    cor = tingir(PETALA_CLARA, PETALA_ROSA, smoothstep(0.0, 0.5, miolo))
    cor = tingir(cor, PETALA_FUNDA, smoothstep(0.45, 1.0, miolo))
    nervura = np.exp(-(v / 0.07) ** 2) * smoothstep(0.05, 0.3, u)
    cor = tingir(cor, NERVURA, 0.8 * nervura * (1 - u))
    fundo = tingir(GARGANTA, GARGANTA_VERDE, smoothstep(0.12, 0.0, u))
    cor = tingir(cor, fundo, smoothstep(0.3, 0.0, u))
    cor = tingir(cor, PINTA, 0.85 * pintas)
    return tingir(cor, CONTORNO, 0.75 * smoothstep(0.86, 1.0, a))


def mapa_de_pintas(u, v, rng, quantidade=26):
    """Pintas escuras no miolo da pétala, como no lírio-oriental."""
    cu = rng.uniform(0.12, 0.62, quantidade)
    cv = rng.uniform(-0.55, 0.55, quantidade)
    raio = rng.uniform(0.016, 0.036, quantidade)
    du = u[..., None] - cu
    dv = (v[..., None] - cv) * 0.3
    pintas = np.exp(-(du**2 + dv**2) / raio**2).max(axis=-1)
    return np.clip(1.5 * pintas, 0.0, 1.0)


def cor_folha(u, v):
    """Verde com nervura clara e listras finas ao longo da folha."""
    cor = tingir(FOLHA_ESCURA, FOLHA, smoothstep(0.0, 0.6, u))
    cor = tingir(cor, FOLHA_CLARA, 0.5 * smoothstep(0.55, 1.0, u))
    cor = cor * (0.8 + 0.1 * (1 + np.cos(v * np.pi * 7)))[..., None]
    cor = tingir(cor, FOLHA_CLARA, 0.55 * np.exp(-(v / 0.12) ** 2))
    return tingir(cor, FOLHA_CLARA, 0.45 * smoothstep(0.8, 1.0, np.abs(v)))
