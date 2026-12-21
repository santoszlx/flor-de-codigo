"""Renderiza todos os quadros em paralelo e entrega ao FFmpeg."""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
import time
from multiprocessing import Pool
from pathlib import Path

from .config import Config

_cena = None


def achar_ffmpeg(caminho: str | None = None) -> str:
    """Caminho do ffmpeg: o informado, a variável FFMPEG ou o que estiver no PATH."""
    escolhido = caminho or os.environ.get("FFMPEG") or shutil.which("ffmpeg")
    if not escolhido:
        raise SystemExit("ffmpeg não encontrado. Instale-o ou use --ffmpeg CAMINHO.")
    return escolhido


def _iniciar(config: Config) -> None:
    global _cena
    from .cena import Cena
    _cena = Cena(config)


def _renderizar(argumentos):
    indice, fps = argumentos
    return _cena.quadro(indice / fps).tobytes()


def gerar_video(config: Config, saida, musica=None, musica_inicio=0.0,
                processos=None, ffmpeg=None) -> Path:
    """Gera o MP4 (H.264, yuv420p). Com `musica`, mistura o áudio a partir de `musica_inicio`."""
    saida = Path(saida)
    saida.parent.mkdir(parents=True, exist_ok=True)
    comando = [achar_ffmpeg(ffmpeg), "-y", "-loglevel", "error",
               "-f", "rawvideo", "-pix_fmt", "rgb24",
               "-s", f"{config.largura}x{config.altura}", "-r", str(config.fps), "-i", "-"]
    if musica:
        comando += ["-ss", str(musica_inicio), "-i", str(musica),
                    "-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", "192k",
                    "-af", f"afade=t=out:st={config.duracao - 1.0}:d=1.0", "-shortest"]
    comando += ["-c:v", "libx264", "-preset", "medium", "-crf", "17",
                "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(saida)]

    total = config.quadros
    processos = processos or max(1, (os.cpu_count() or 2) - 1)
    inicio = time.time()
    with subprocess.Popen(comando, stdin=subprocess.PIPE) as ff:
        with Pool(processos, initializer=_iniciar, initargs=(config,)) as pool:
            tarefas = ((i, config.fps) for i in range(total))
            for feitos, quadro in enumerate(pool.imap(_renderizar, tarefas, chunksize=2), 1):
                ff.stdin.write(quadro)
                if feitos % config.fps == 0 or feitos == total:
                    gasto = time.time() - inicio
                    print(f"\r  {feitos}/{total} quadros ({gasto:.0f} s)", end="", file=sys.stderr)
        ff.stdin.close()
        ff.wait()
    print(file=sys.stderr)
    if ff.returncode:
        raise SystemExit(f"o ffmpeg terminou com erro ({ff.returncode})")
    return saida


def exportar_gif(video, gif, largura=360, fps=12, ffmpeg=None) -> Path:
    """Prévia leve em GIF (para o README, por exemplo)."""
    gif = Path(gif)
    gif.parent.mkdir(parents=True, exist_ok=True)
    filtro = (f"fps={fps},scale={largura}:-1:flags=lanczos,split[a][b];"
              "[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=3")
    subprocess.run([achar_ffmpeg(ffmpeg), "-y", "-loglevel", "error", "-i", str(video),
                    "-vf", filtro, str(gif)], check=True)
    return gif
