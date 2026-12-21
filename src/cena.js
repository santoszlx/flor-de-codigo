// Junta tudo num quadro: buquê, luz, toque, caracteres, brilho, fumaça e estrelas.

import { BALANCO, INTRO, LOOP, ROLAGEM } from './config.js';
import { Estrelas, Faiscas, Fumaca } from './atmosfera.js';
import { Nuvem } from './geometria.js';
import { GRAUS, TAU, clamp, multiplicar, rotacao, smoothstep } from './matematica.js';
import { Atlas, Camera, Grade, LUZ, borrar, tom } from './render.js';

const PIVO = [0, 2, 0]; // ponto em volta do qual a flor gira

export class Cena {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camadaGlifos = document.createElement('canvas');
    this.camadaBrilho = document.createElement('canvas');
    this.nuvem = new Nuvem();
    this.camera = new Camera();
    this.faiscas = new Faiscas();
  }

  usarBuque(buque, paleta, semente) {
    this.buque = buque;
    this.paleta = paleta;
    this.fumaca = new Fumaca(semente);
    this.estrelas = new Estrelas(semente);
    this.limites = buque.limites();
    if (this.grade) this.camera.enquadrar(this.limites, this.largura, this.altura);
  }

  // Tamanho do painel em pixels do aparelho; o caractere cresce em telas grandes.
  redimensionar(largura, altura) {
    this.canvas.width = largura;
    this.canvas.height = altura;
    const cl = clamp(Math.round(largura / 190), 4, 14), ca = Math.round((cl * 4) / 3);
    this.colunas = Math.floor(largura / cl);
    this.linhas = Math.floor(altura / ca);
    this.largura = this.colunas * cl;
    this.altura = this.linhas * ca;
    this.margem = [Math.floor((largura - this.largura) / 2), Math.floor((altura - this.altura) / 2)];
    this.escala = cl / 6;
    this.grade = new Grade(this.colunas, this.linhas);
    this.atlas = new Atlas(cl, ca);
    const celulas = this.colunas * this.linhas;
    this.luz = new Float32Array(celulas * 3);
    this.nivel = new Float32Array(celulas);
    this.densidade = new Float32Array(celulas);
    this.brilhoPerto = new Float32Array(celulas * 3);
    this.brilhoLonge = new Float32Array(celulas * 3);
    this.temporario = new Float32Array(celulas * 3);
    this.camadaGlifos.width = this.largura;
    this.camadaGlifos.height = this.altura;
    this.imagemGlifos = new ImageData(this.largura, this.altura);
    this.pixels = new Uint32Array(this.imagemGlifos.data.buffer);
    this.camadaBrilho.width = this.colunas;
    this.camadaBrilho.height = this.linhas;
    this.imagemBrilho = new ImageData(this.colunas, this.linhas);
    if (this.limites) this.camera.enquadrar(this.limites, this.largura, this.altura);
  }

  // Giro lento enquanto cresce, balanço depois que abre e o giro feito com o dedo.
  orientacao(t, toque) {
    const fase = (TAU * (t - INTRO)) / LOOP, entra = smoothstep(INTRO - 1.5, INTRO + 1, t);
    const giro = -12 * GRAUS * (1 - smoothstep(0, INTRO, t)) + BALANCO * entra * Math.sin(fase);
    const rolagem = ROLAGEM * entra * Math.sin(fase + 0.9);
    const balanco = multiplicar(rotacao([0, 0, 1], rolagem), rotacao([0, 1, 0], giro + toque.giro));
    return multiplicar(rotacao([1, 0, 0], toque.inclinacao), balanco);
  }

  desenhar(t, toque, agora, dt) {
    if (!this.buque || !this.grade) return;
    this.nuvem.limpar();
    this.buque.emitir(t, this.nuvem);
    this.grade.limpar();
    this.projetar(this.orientacao(t, toque), toque, agora);
    this.grade.reduzir();
    this.fumaca.campo(t, this.colunas, this.linhas, this.densidade);
    this.misturarFumaca();
    this.atlas.carimbar(this.luz, this.nivel, this.colunas, this.linhas,
      this.pixels, this.largura);
    this.camadaGlifos.getContext('2d').putImageData(this.imagemGlifos, 0, 0);
    this.prepararBrilho();
    this.compor(t, dt);
  }

  // Gira, ilumina, projeta e aplica o efeito do toque em cada ponto.
  projetar(m, toque, agora) {
    const d = this.nuvem.dados, cam = this.camera, grade = this.grade;
    const [ex, ey, ez] = cam.olho, F = cam.frente, R = cam.direita, U = cam.cima;
    const [qx, qy, qz] = PIVO, [lx, ly, lz] = LUZ;
    const passoX = grade.sub / (this.largura / this.colunas);
    const passoY = grade.sub / (this.altura / this.linhas);
    const ondas = toque.ondas.map((o) => ({ ...o, idade: agora - o.inicio }));
    const [mx, my] = this.margem, escala = this.escala;
    const cursor = toque.cursor.ativo ? [toque.cursor.x - mx, toque.cursor.y - my] : null;
    for (let i = 0, o = 0; i < this.nuvem.n; i++, o += 12) {
      const x0 = d[o] - qx, y0 = d[o + 1] - qy, z0 = d[o + 2] - qz;
      const rx = m[0] * x0 + m[1] * y0 + m[2] * z0 + qx - ex;
      const ry = m[3] * x0 + m[4] * y0 + m[5] * z0 + qy - ey;
      const rz = m[6] * x0 + m[7] * y0 + m[8] * z0 + qz - ez;
      const prof = rx * F[0] + ry * F[1] + rz * F[2];
      if (prof <= 0.1) continue;
      let sx = cam.cx + (cam.foco * (rx * R[0] + ry * R[1] + rz * R[2])) / prof;
      let sy = cam.cy - (cam.foco * (rx * U[0] + ry * U[1] + rz * U[2])) / prof;
      const nx = m[0] * d[o + 3] + m[1] * d[o + 4] + m[2] * d[o + 5];
      const ny = m[3] * d[o + 3] + m[4] * d[o + 4] + m[5] * d[o + 5];
      const nz = m[6] * d[o + 3] + m[7] * d[o + 4] + m[8] * d[o + 5];
      const difusa = Math.abs(nx * lx + ny * ly + nz * lz);
      const vista = Math.abs(nx * rx + ny * ry + nz * rz) / Math.hypot(rx, ry, rz);
      const borda = 0.25 * (1 - vista) ** 4, k = 0.38 + 0.65 * difusa;
      let extra = 0;
      for (const onda of ondas) {
        const ddx = sx - onda.x + mx, ddy = sy - onda.y + my, dist = Math.hypot(ddx, ddy) || 1;
        const frente = onda.idade * 900 * escala, vida = Math.max(0, 1 - onda.idade / 1.2);
        const forca = Math.exp(-(((dist - frente) / (60 * escala)) ** 2)) * vida * vida;
        sx += (ddx / dist) * forca * 14 * escala;
        sy += (ddy / dist) * forca * 14 * escala;
        extra += 0.9 * forca;
      }
      if (cursor) extra += 0.35 * Math.exp(-((Math.hypot(sx - cursor[0], sy - cursor[1]) / (90 * escala)) ** 2));
      grade.escrever((sx * passoX) | 0, (sy * passoY) | 0, prof,
        d[o + 6] * k + borda * (0.5 + 0.5 * d[o + 6]) + d[o + 9] + extra,
        d[o + 7] * k + borda * (0.5 + 0.5 * d[o + 7]) + d[o + 10] + 0.8 * extra,
        d[o + 8] * k + borda * (0.5 + 0.5 * d[o + 8]) + d[o + 11] + 0.9 * extra);
    }
  }

  // Põe a fumaça onde a flor não cobre e decide o caractere de cada célula.
  misturarFumaca() {
    const { celula, cobertura } = this.grade, cor = this.paleta.fumaca;
    for (let c = 0; c < this.nivel.length; c++) {
      const vazio = 1 - cobertura[c], f = this.densidade[c];
      let soma = 0;
      for (let q = 0; q < 3; q++) {
        const luz = celula[c * 3 + q] + 0.6 * f * vazio * cor[q];
        this.luz[c * 3 + q] = luz;
        this.brilhoPerto[c * 3 + q] = luz;
        this.brilhoLonge[c * 3 + q] = luz + 0.4 * f * cor[q];
        soma += luz;
      }
      this.nivel[c] = clamp(0.15 * cobertura[c] + soma / 3, 0, 1);
    }
  }

  // Brilho difuso: um desfoque curto e um longo somados, numa imagem pequena.
  prepararBrilho() {
    const { colunas, linhas, temporario } = this;
    borrar(this.brilhoPerto, temporario, colunas, linhas, 1);
    borrar(this.brilhoLonge, temporario, colunas, linhas, Math.max(2, Math.round(colunas / 45)));
    const px = this.imagemBrilho.data;
    for (let c = 0; c < colunas * linhas; c++) {
      for (let q = 0; q < 3; q++) {
        px[c * 4 + q] = 255 * tom(0.45 * this.brilhoPerto[c * 3 + q] + 0.4 * this.brilhoLonge[c * 3 + q]);
      }
      px[c * 4 + 3] = 255;
    }
    this.camadaBrilho.getContext('2d').putImageData(this.imagemBrilho, 0, 0);
  }

  compor(t, dt) {
    const { ctx, canvas, largura, altura } = this, [mx, my] = this.margem;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(this.camadaBrilho, mx, my, largura, altura);
    ctx.drawImage(this.camadaGlifos, mx, my);
    ctx.save();
    ctx.translate(mx, my);
    this.estrelas.desenhar(ctx, t, largura, altura, this.escala);
    ctx.restore();
    this.faiscas.desenhar(ctx, dt);
    ctx.globalCompositeOperation = 'source-over';
    const vinheta = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, canvas.height * 0.3,
      canvas.width / 2, canvas.height / 2, canvas.height * 0.75);
    vinheta.addColorStop(0, 'rgba(0,0,0,0)');
    vinheta.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = vinheta;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const escuro = 1 - smoothstep(0, 0.4, t);
    if (escuro > 0) {
      ctx.fillStyle = `rgba(0,0,0,${escuro})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }
}
