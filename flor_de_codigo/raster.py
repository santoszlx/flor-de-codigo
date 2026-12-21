"""Câmera, luz, z-buffer em grade de caracteres e brilho difuso."""

from __future__ import annotations

import numpy as np
from PIL import Image, ImageDraw

from .fontes import fonte_mono
from .matematica import normalizar

LUZ = normalizar([-0.45, 0.7, 0.55])
RAMPA = " .,:;-=+*#%@"


class Camera:
    """Câmera com perspectiva que olha de `olho` para `alvo`."""

    def __init__(self, largura, altura, olho, alvo, campo_graus):
        self.largura, self.altura = largura, altura
        self.olho = np.asarray(olho, dtype=np.float64)
        frente = normalizar(np.asarray(alvo, dtype=np.float64) - self.olho)
        direita = normalizar(np.cross(frente, [0.0, 1.0, 0.0]))
        self.eixos = np.stack([direita, np.cross(direita, frente), frente])
        self.foco = (altura / 2) / np.tan(np.radians(campo_graus) / 2)

    def projetar(self, pos):
        """Pontos 3D -> (x em pixels, y em pixels, profundidade)."""
        rel = (pos - self.olho) @ self.eixos.T
        z = rel[:, 2]
        seguro = np.maximum(z, 1e-6)
        px = self.largura / 2 + self.foco * rel[:, 0] / seguro
        py = self.altura / 2 - self.foco * rel[:, 1] / seguro
        return px, py, z


def iluminar(pos, normal, cor, brilho, olho):
    """Luz difusa dos dois lados da superfície, borda acesa e luz própria."""
    difusa = np.abs(normal @ LUZ)
    vista = normalizar(olho - pos)
    borda = (1 - np.abs(np.sum(normal * vista, axis=1))) ** 4
    return (cor * (0.38 + 0.65 * difusa)[:, None]
            + (0.25 * borda)[:, None] * (0.5 + 0.5 * cor) + brilho)


class Grade:
    """Z-buffer com 2x2 subamostras por caractere, para bordas suaves."""

    def __init__(self, colunas, linhas, celula_l, celula_a, sub=2):
        self.colunas, self.linhas = colunas, linhas
        self.celula_l, self.celula_a, self.sub = celula_l, celula_a, sub

    def rasterizar(self, px, py, z, cor):
        """Fica com o ponto mais próximo em cada subamostra.

        Devolve a cor média de cada célula e a fração dela que está coberta.
        """
        sub, L, C = self.sub, self.linhas * self.sub, self.colunas * self.sub
        sx = np.floor(px * sub / self.celula_l).astype(np.int64)
        sy = np.floor(py * sub / self.celula_a).astype(np.int64)
        ok = (sx >= 0) & (sx < C) & (sy >= 0) & (sy < L) & (z > 0)
        idx, z, cor = sy[ok] * C + sx[ok], z[ok], cor[ok]
        ordem = np.lexsort((z, idx))
        idx, cor = idx[ordem], cor[ordem]
        primeiro = np.ones(idx.shape, dtype=bool)
        primeiro[1:] = idx[1:] != idx[:-1]
        buffer = np.zeros((L * C, 3))
        cobertura = np.zeros(L * C)
        buffer[idx[primeiro]] = cor[primeiro]
        cobertura[idx[primeiro]] = 1.0
        buffer = buffer.reshape(self.linhas, sub, self.colunas, sub, 3).mean(axis=(1, 3))
        cobertura = cobertura.reshape(self.linhas, sub, self.colunas, sub).mean(axis=(1, 3))
        return buffer, cobertura


class Atlas:
    """Desenho de cada caractere da rampa, pronto para carimbar na grade."""

    def __init__(self, celula_l, celula_a, rampa=RAMPA):
        fonte = fonte_mono(max(4, round(celula_a * 1.25)))
        mascaras = []
        for c in rampa:
            img = Image.new("L", (celula_l, celula_a))
            if c.strip():
                desenho = ImageDraw.Draw(img)
                x0, y0, x1, y1 = desenho.textbbox((0, 0), c, font=fonte)
                desenho.text(((celula_l - (x1 - x0)) / 2 - x0,
                              (celula_a - (y1 - y0)) / 2 - y0), c, fill=255, font=fonte)
            mascaras.append(np.asarray(img, dtype=np.float64) / 255)
        ordem = np.argsort([m.mean() for m in mascaras], kind="stable")
        self.mascaras = np.stack([mascaras[i] for i in ordem])
        self.rampa = "".join(rampa[i] for i in ordem)

    def compor(self, cor, nivel):
        """Imagem em pixels: cada célula vira um caractere da rampa, colorido."""
        n = len(self.mascaras)
        i = np.clip(np.rint(nivel * (n - 1)), 0, n - 1).astype(np.intp)
        linhas, colunas = nivel.shape
        ca, cl = self.mascaras.shape[1:]
        tinta = self.mascaras[i].transpose(0, 2, 1, 3).reshape(linhas * ca, colunas * cl)
        return np.repeat(np.repeat(cor, ca, axis=0), cl, axis=1) * tinta[..., None]


def desfocar(img, sigma):
    """Desfoque gaussiano separável nos dois primeiros eixos."""
    r = max(1, int(3 * sigma))
    pesos = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    pesos /= pesos.sum()
    saida = img
    for eixo in (0, 1):
        borda = [(0, 0)] * img.ndim
        borda[eixo] = (r, r)
        cheio = np.pad(saida, borda)
        n = saida.shape[eixo]
        saida = sum(w * np.take(cheio, np.arange(i, i + n), axis=eixo)
                    for i, w in enumerate(pesos))
    return saida


def ampliar(img, largura, altura):
    """Redimensiona uma imagem (h, w, canais) com interpolação bilinear."""
    canais = [np.asarray(Image.fromarray(np.ascontiguousarray(img[..., c], dtype=np.float32))
                         .resize((largura, altura), Image.Resampling.BILINEAR))
              for c in range(img.shape[2])]
    return np.stack(canais, axis=-1)


def vinheta(altura, largura):
    """Escurece de leve as bordas do painel."""
    y = np.linspace(-1, 1, altura)[:, None]
    x = np.linspace(-1, 1, largura)[None, :]
    return np.clip(1.0 - 0.3 * x**2 - 0.22 * y**4, 0.0, 1.0)
