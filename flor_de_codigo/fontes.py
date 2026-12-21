"""Procura uma fonte monoespaçada instalada no sistema."""

from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

from PIL import ImageFont

NOMES = ("CascadiaMono.ttf", "consola.ttf", "DejaVuSansMono.ttf",
         "LiberationMono-Regular.ttf", "Menlo.ttc", "Monaco.ttf")

PASTAS = (
    Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts",
    Path.home() / "AppData/Local/Microsoft/Windows/Fonts",
    Path("/usr/share/fonts"),
    Path("/usr/local/share/fonts"),
    Path.home() / ".fonts",
    Path("/Library/Fonts"),
    Path("/System/Library/Fonts"),
)


@lru_cache(maxsize=1)
def caminho_fonte_mono() -> Path | None:
    """Caminho da primeira fonte da lista que existir (ou a da variável FLOR_FONTE)."""
    escolhida = os.environ.get("FLOR_FONTE")
    if escolhida and Path(escolhida).is_file():
        return Path(escolhida)
    for nome in NOMES:
        for pasta in PASTAS:
            if not pasta.is_dir():
                continue
            if (pasta / nome).is_file():
                return pasta / nome
            achada = next(pasta.rglob(nome), None)
            if achada:
                return achada
    return None


@lru_cache(maxsize=None)
def fonte_mono(tamanho: int):
    """Fonte monoespaçada no tamanho pedido (cai na fonte padrão do Pillow se faltar)."""
    caminho = caminho_fonte_mono()
    if caminho:
        return ImageFont.truetype(str(caminho), tamanho)
    return ImageFont.load_default(size=tamanho)
