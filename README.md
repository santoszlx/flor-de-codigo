# Flor de Código

Um lírio desenhado com caracteres de texto que nasce, cresce e desabrocha em 15 segundos. Na parte de baixo do vídeo aparece, sendo digitado, o próprio código Python que desenha a flor.

<p align="center">
  <img src="docs/preview.gif" alt="Prévia do vídeo: o lírio cresce em cima e o código é digitado embaixo" width="320">
</p>

O vídeo sai pronto para TikTok, Reels e Shorts: 1080 × 1920, 30 fps, H.264.

![Etapas: broto, botões, contorno, cor e flor aberta](docs/etapas.png)

## Como funciona

Não tem nenhuma imagem ou modelo 3D pronto. Tudo é calculado com NumPy, quadro a quadro:

1. **Geometria** (`geometria.py`): cada pétala é uma superfície paramétrica em (u, v). O parâmetro `bloom` leva a pétala da forma de botão (quase em pé, fechada em volta do eixo) até aberta, com a ponta virada para fora. Folhas, hastes e estames seguem a mesma ideia.
2. **Cor** (`cores.py`): degradê do rosa-claro da borda ao magenta do miolo, nervura central, garganta esverdeada e pintas escuras, como num lírio-oriental.
3. **Câmera e luz** (`raster.py`): os pontos passam por uma projeção em perspectiva e um z-buffer com 2 × 2 subamostras por célula. Depois de iluminada, cada célula vira um caractere da rampa ` .,:;-=+*#%@`: quanto mais clara, mais "cheio" é o caractere.
4. **Atmosfera** (`atmosfera.py`): véus de fumaça feitos de senoides e estrelinhas de quatro pontas que piscam.
5. **Painel de código** (`painel_codigo.py`): pega trechos reais do projeto com `ast`, mantendo o número de linha de verdade, e os digita com realce de sintaxe e cursor.
6. **Vídeo** (`video.py`): os quadros são desenhados em paralelo e enviados direto para o FFmpeg.

### Linha do tempo

| Tempo | O que acontece |
|---|---|
| 0–2 s | capim e haste crescem de baixo para cima |
| 2–3,5 s | três botões brancos acendem; a fumaça entra |
| 3,5–7,5 s | o contorno das pétalas é desenhado, a cor corre da base até a ponta e as flores abrem |
| 7,5–15 s | loop: a flor balança, um brilho percorre as pétalas e as estrelas piscam |

A flor termina de abrir perto dos 7,5 s. Se a música tiver um "drop", vale fazer os dois coincidirem com `--musica-inicio`.

## Como usar

Precisa de Python 3.10 ou mais novo e do [FFmpeg](https://ffmpeg.org/) no PATH.

```bash
pip install -r requirements.txt
python -m flor_de_codigo
```

O vídeo sai em `saida/flor-de-codigo.mp4` (cerca de 1 minuto num processador de 6 núcleos).

| Opção | Para quê |
|---|---|
| `--quadro 9.5` | salva só o quadro desse segundo em `saida/quadro.png`, bom para testar mudanças |
| `--escala 0.5` | prévia mais leve em 540 × 960 |
| `--titulo "seu @"` | troca o texto no topo do painel de código |
| `--musica faixa.mp3 --musica-inicio 42` | coloca a música começando no segundo 42 da faixa |
| `--gif docs/preview.gif` | também exporta uma prévia em GIF |
| `--processos 4` | limita quantos quadros são desenhados ao mesmo tempo |
| `--ffmpeg CAMINHO` | usa um ffmpeg fora do PATH |

O painel de código procura Cascadia Mono, Consolas, DejaVu Sans Mono ou Menlo. Para usar outra fonte, aponte a variável `FLOR_FONTE` para o arquivo `.ttf`.

## Estrutura

```
flor_de_codigo/
├── __main__.py       linha de comando
├── config.py         tamanho do vídeo, duração e tempos do loop
├── matematica.py     smoothstep, mix, rotação, curvas de Bézier
├── cores.py          paleta e texturas das pétalas e folhas
├── geometria.py      Folha, Haste e Lirio como nuvens de pontos
├── buque.py          posição e tempo de cada parte do arranjo
├── atmosfera.py      fumaça e estrelas
├── raster.py         câmera, luz, z-buffer, caracteres e desfoque
├── painel_codigo.py  trechos do código, realce de sintaxe e digitação
├── cena.py           junta tudo em um quadro
└── video.py          renderização em paralelo e FFmpeg
tests/                testes com unittest
```

Para rodar os testes:

```bash
python -m unittest discover tests
```

## Ideias para variar

- Trocar a paleta em `cores.py` para fazer um lírio branco, amarelo ou laranja.
- Mudar a rampa de caracteres em `raster.py` (por exemplo, só `·•●`).
- Escolher outros trechos para o painel em `TRECHOS`, dentro de `painel_codigo.py`.
- Montar outro arranjo em `buque.py`, com mais flores ou outro ângulo de câmera.

## Licença

MIT
