"""Funções matemáticas pequenas usadas pelo desenho inteiro."""

from __future__ import annotations

import math

import numpy as np

TAU = 2.0 * math.pi


def smoothstep(a, b, x):
    """Vai de 0 (em a) a 1 (em b) com começo e fim suaves. Aceita a > b."""
    t = np.clip((np.asarray(x, dtype=np.float64) - a) / (b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def mix(a, b, t):
    """Interpolação linear entre a e b."""
    return a + (b - a) * t


def spike(x, nitidez):
    """Pico estreito: só fica perto de 1 quando x está perto de 1."""
    return np.power(np.clip(x, 0.0, 1.0), nitidez)


def normalizar(v):
    """Deixa cada vetor (último eixo) com comprimento 1."""
    v = np.asarray(v, dtype=np.float64)
    n = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / np.maximum(n, 1e-9)


def rotacao(eixo, angulo) -> np.ndarray:
    """Matriz 3x3 que gira `angulo` radianos em volta de `eixo`."""
    x, y, z = normalizar(eixo)
    c, s = math.cos(angulo), math.sin(angulo)
    k = 1.0 - c
    return np.array([
        [c + x * x * k, x * y * k - z * s, x * z * k + y * s],
        [y * x * k + z * s, c + y * y * k, y * z * k - x * s],
        [z * x * k - y * s, z * y * k + x * s, c + z * z * k],
    ])


def base_ortonormal(eixo):
    """Dois vetores perpendiculares ao eixo e entre si."""
    a = normalizar(eixo)
    apoio = np.array([0.0, 0.0, 1.0]) if abs(a[2]) < 0.9 else np.array([1.0, 0.0, 0.0])
    e1 = normalizar(np.cross(apoio, a))
    return e1, np.cross(a, e1)


def bezier(p0, p1, p2, p3, s):
    """Ponto(s) de uma curva de Bézier cúbica para s entre 0 e 1."""
    s = np.asarray(s, dtype=np.float64)[..., None]
    m = 1.0 - s
    return m**3 * p0 + 3 * m * m * s * p1 + 3 * m * s * s * p2 + s**3 * p3


def bezier_tangente(p0, p1, p2, p3, s):
    """Derivada da curva de Bézier (direção em que ela anda)."""
    s = np.asarray(s, dtype=np.float64)[..., None]
    m = 1.0 - s
    return 3 * m * m * (p1 - p0) + 6 * m * s * (p2 - p1) + 3 * s * s * (p3 - p2)


def integrar_curva(angulos, comprimento):
    """Percorre uma curva plana andando, a cada passo, na direção do ângulo.

    Devolve (r, h): quanto a curva já andou para fora e para cima.
    """
    angulos = np.asarray(angulos, dtype=np.float64)
    passo = comprimento / max(len(angulos) - 1, 1)
    meio = (angulos[1:] + angulos[:-1]) / 2
    r = np.concatenate([[0.0], np.cumsum(np.cos(meio))]) * passo
    h = np.concatenate([[0.0], np.cumsum(np.sin(meio))]) * passo
    return r, h
