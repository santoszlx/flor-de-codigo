"""Linha de comando: python -m flor_de_codigo --help"""

from __future__ import annotations

import argparse
from dataclasses import replace
from pathlib import Path

from PIL import Image

from .config import Config


def main(argv=None) -> None:
    p = argparse.ArgumentParser(
        prog="python -m flor_de_codigo",
        description="Gera o vídeo do lírio desenhado em caracteres, com o código sendo digitado.")
    p.add_argument("--saida", default="saida/flor-de-codigo.mp4", help="arquivo MP4 de saída")
    p.add_argument("--quadro", type=float, metavar="SEGUNDO",
                   help="em vez do vídeo, salva só o quadro deste instante em PNG")
    p.add_argument("--png", default="saida/quadro.png", help="arquivo do --quadro")
    p.add_argument("--escala", type=float, default=1.0,
                   help="1 = 1080x1920; 0.5 gera uma prévia mais rápida")
    p.add_argument("--titulo", help="texto no topo do painel de código")
    p.add_argument("--musica", help="áudio para colocar no vídeo (mp3, wav...)")
    p.add_argument("--musica-inicio", type=float, default=0.0, metavar="SEGUNDO",
                   help="de que ponto da música começar")
    p.add_argument("--processos", type=int, help="quantos quadros desenhar ao mesmo tempo")
    p.add_argument("--gif", help="também exporta uma prévia em GIF neste caminho")
    p.add_argument("--ffmpeg", help="caminho do ffmpeg, se não estiver no PATH")
    args = p.parse_args(argv)

    config = Config().escalada(args.escala)
    if args.titulo:
        config = replace(config, titulo=args.titulo)

    if args.quadro is not None:
        from .cena import Cena
        destino = Path(args.png)
        destino.parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray(Cena(config).quadro(args.quadro)).save(destino)
        print(destino)
        return

    from .video import exportar_gif, gerar_video
    video = gerar_video(config, args.saida, args.musica, args.musica_inicio,
                        args.processos, args.ffmpeg)
    print(video)
    if args.gif:
        print(exportar_gif(video, args.gif, ffmpeg=args.ffmpeg))


if __name__ == "__main__":
    main()
