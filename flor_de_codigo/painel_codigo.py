"""Painel de baixo: trechos do próprio código sendo digitados."""

from __future__ import annotations

import ast
import keyword
import re
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from .config import Config
from .fontes import fonte_mono

PACOTE = Path(__file__).resolve().parent


@dataclass(frozen=True)
class Trecho:
    """Uma função do projeto que aparece no vídeo."""

    arquivo: str     # relativo à pasta do pacote
    nome: str        # "funcao" ou "Classe.metodo"
    max_linhas: int  # mostra só o começo dela


# Na ordem em que aparecem: o que está crescendo na tela vem primeiro.
TRECHOS = (
    Trecho("geometria.py", "Folha.nuvem", 10),
    Trecho("geometria.py", "Lirio.petala", 13),
    Trecho("cores.py", "cor_petala", 12),
    Trecho("atmosfera.py", "Fumaca.campo", 10),
    Trecho("cena.py", "Cena.render_arte", 14),
)

CORES = {
    "texto": (226, 224, 233),
    "palavra": (255, 112, 160),
    "constante": (255, 160, 196),
    "numero": (247, 190, 140),
    "string": (178, 226, 140),
    "comentario": (104, 102, 120),
    "self": (186, 168, 206),
    "definicao": (255, 214, 232),
    "numero_linha": (78, 76, 92),
    "titulo": (244, 244, 247),
    "cursor": (240, 240, 244),
    "fundo": (0, 0, 0),
}
CONSTANTES = {"None", "True", "False"}
PALAVRAS = set(keyword.kwlist) - CONSTANTES

TOKEN = re.compile(r"""
    (?P<comentario>\#.*)
  | (?P<string>"[^"]*"|'[^']*')
  | (?P<numero>\b\d+\.?\d*(?:e[-+]?\d+)?\b|\.\d+)
  | (?P<nome>[A-Za-z_]\w*)
  | (?P<resto>\s+|.)
""", re.VERBOSE)


@dataclass
class Linha:
    """Uma linha do painel, com o tipo de cada caractere para colorir."""

    numero: str
    chars: list = field(default_factory=list)
    tipos: list = field(default_factory=list)
    pausa: float = 2.5  # peso do "Enter" no fim da linha


def realcar(texto: str):
    """Separa a linha em caracteres e diz o tipo (cor) de cada um."""
    tipos, anterior = [], ""
    for m in TOKEN.finditer(texto):
        tipo, pedaco = m.lastgroup, m.group()
        if tipo == "nome":
            if pedaco in PALAVRAS:
                tipo = "palavra"
            elif pedaco in CONSTANTES:
                tipo = "constante"
            elif pedaco == "self":
                tipo = "self"
            elif anterior in ("def", "class"):
                tipo = "definicao"
            else:
                tipo = "texto"
            anterior = pedaco
        elif tipo == "resto":
            tipo = "texto"
            if pedaco.strip():
                anterior = ""
        tipos.extend([tipo] * len(pedaco))
    return list(texto), tipos


def extrair(caminho, nome: str, max_linhas: int):
    """Acha a função (ou "Classe.metodo") e devolve [(número da linha, texto)]."""
    texto = Path(caminho).read_text(encoding="utf-8")
    no = ast.parse(texto)
    for parte in nome.split("."):
        filhos = [n for n in ast.iter_child_nodes(no)
                  if isinstance(n, (ast.FunctionDef, ast.ClassDef)) and n.name == parte]
        if not filhos:
            raise ValueError(f"não achei {nome!r} em {caminho}")
        no = filhos[0]
    linhas = texto.splitlines()[no.lineno - 1:no.end_lineno]
    recuo = len(linhas[0]) - len(linhas[0].lstrip())
    return [(no.lineno + i, linha[recuo:]) for i, linha in enumerate(linhas)][:max_linhas]


def quebrar(numero: str, chars, tipos, largura: int):
    """Quebra uma linha longa como um editor com quebra automática."""
    linhas, primeira = [], True
    recuo = len(chars) - len("".join(chars).lstrip(" ")) + 4
    while len(chars) > largura:
        virgulas = [i + 1 for i in range(largura) if chars[i] == ","]
        espacos = [i for i in range(largura) if chars[i] == " "]
        corte = max(virgulas, default=0)
        if corte < largura * 0.6:
            corte = max(espacos + [corte], default=0)
        if corte <= recuo + 1:
            corte = largura
        linhas.append(Linha(numero if primeira else "", chars[:corte], tipos[:corte]))
        resto_c, resto_t = chars[corte:], tipos[corte:]
        while resto_c and resto_c[0] == " ":
            resto_c, resto_t = resto_c[1:], resto_t[1:]
        chars, tipos, primeira = [" "] * recuo + resto_c, ["texto"] * recuo + resto_t, False
    linhas.append(Linha(numero if primeira else "", chars, tipos))
    return linhas


def montar_linhas(trechos, raiz, largura: int):
    """Todas as linhas do painel: cabeçalho com o arquivo e depois o código."""
    linhas = []
    for i, trecho in enumerate(trechos):
        if i:
            linhas.append(Linha("", pausa=12.0))
        linhas.append(Linha("", *realcar(f"# {trecho.arquivo}")))
        for numero, texto in extrair(Path(raiz) / trecho.arquivo, trecho.nome, trecho.max_linhas):
            linhas.extend(quebrar(str(numero), *realcar(texto), largura))
    return linhas


def agenda(linhas, inicio: float, fim: float):
    """Quando cada caractere aparece. O recuo entra de uma vez, como num editor."""
    pesos, posicoes = [], []
    for i, linha in enumerate(linhas):
        recuo = len(linha.chars) - len("".join(linha.chars).lstrip(" "))
        for j in range(len(linha.chars)):
            pesos.append(0.0 if j < recuo else 1.0)
            posicoes.append((i, j + 1))
        pesos.append(linha.pausa)
        posicoes.append((i + 1, 0))
    acumulado = np.cumsum(pesos)
    return inicio + (fim - inicio) * acumulado / acumulado[-1], posicoes


class PainelDeCodigo:
    """Desenha o painel de código de um instante qualquer do vídeo."""

    def __init__(self, config: Config, trechos=TRECHOS, raiz=PACOTE):
        e = config.escala
        self.titulo = config.titulo
        self.largura, self.altura = config.largura, config.altura_codigo
        self.fonte = fonte_mono(max(6, round(21 * e)))
        self.fonte_titulo = fonte_mono(max(6, round(27 * e)))
        self.avanco = self.fonte.getlength("M")
        self.entrelinha = max(8, round(29 * e))
        self.x_titulo, self.y_titulo = round(52 * e), round(34 * e)
        self.x_numero, self.x_codigo = round(92 * e), round(114 * e)
        self.y_codigo = round(106 * e)
        colunas = int((self.largura - self.x_codigo - 24 * e) // self.avanco)
        self.linhas = montar_linhas(trechos, raiz, colunas)
        self.visiveis = max(1, int((self.altura - self.y_codigo - 12 * e) // self.entrelinha))
        self.fim = config.duracao - 0.6
        self.tempos, self.posicoes = agenda(self.linhas, 0.35, self.fim)

    def progresso(self, t: float):
        """(linha onde está o cursor, quantos caracteres dela já foram digitados)."""
        n = int(np.searchsorted(self.tempos, t, side="right"))
        if n == 0:
            return 0, 0
        linha, feitos = self.posicoes[n - 1]
        if linha >= len(self.linhas):
            return len(self.linhas) - 1, len(self.linhas[-1].chars)
        return linha, feitos

    def desenhar(self, t: float) -> np.ndarray:
        img = Image.new("RGB", (self.largura, self.altura), CORES["fundo"])
        d = ImageDraw.Draw(img)
        d.text((self.x_titulo, self.y_titulo), self.titulo,
               fill=CORES["titulo"], font=self.fonte_titulo)
        atual, feitos = self.progresso(t)
        primeira = max(0, atual - self.visiveis + 1)
        for k, i in enumerate(range(primeira, atual + 1)):
            linha = self.linhas[i]
            y = self.y_codigo + k * self.entrelinha
            luz = (0.22, 0.5, 0.82)[k] if primeira > 0 and k < 3 else 1.0
            if linha.numero:
                largura_num = self.fonte.getlength(linha.numero)
                d.text((self.x_numero - largura_num, y), linha.numero,
                       fill=_apagar(CORES["numero_linha"], luz), font=self.fonte)
            n = len(linha.chars) if i < atual else feitos
            for coluna, texto, tipo in _pedacos(linha.chars[:n], linha.tipos[:n]):
                d.text((self.x_codigo + coluna * self.avanco, y), texto,
                       fill=_apagar(CORES[tipo], luz), font=self.fonte)
            if i == atual and (t < self.fim or int(t * 2.2) % 2 == 0):
                x = self.x_codigo + n * self.avanco
                d.rectangle((x, y + 2, x + 0.45 * self.avanco, y + self.entrelinha - 6),
                            fill=CORES["cursor"])
        return np.asarray(img)


def _pedacos(chars, tipos):
    """Agrupa caracteres vizinhos da mesma cor: (coluna, texto, tipo)."""
    inicio = 0
    for j in range(1, len(chars) + 1):
        if j == len(chars) or tipos[j] != tipos[inicio]:
            yield inicio, "".join(chars[inicio:j]), tipos[inicio]
            inicio = j


def _apagar(cor, luz: float):
    """Mistura a cor com o fundo (para o degradê do topo do painel)."""
    return tuple(round(c * luz + f * (1 - luz)) for c, f in zip(cor, CORES["fundo"]))
