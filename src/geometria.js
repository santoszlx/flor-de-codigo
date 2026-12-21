// Formas 3D do buquê como nuvens de pontos: folhas, hastes e lírios.

import { INTRO } from './config.js';
import * as C from './cores.js';
import { criarAleatorio } from './aleatorio.js';
import {
  GRAUS, TAU, baseOrtonormal, bezier, bezierTangente, cross, integrarCurva,
  mix, normalizar, smoothstep, spike,
} from './matematica.js';

// Pontos prontos para desenhar. Cada ponto ocupa 12 números:
// posição (3), normal (3), cor da superfície (3) e luz própria (3).
export class Nuvem {
  constructor(capacidade = 1 << 16) {
    this.n = 0;
    this.dados = new Float32Array(capacidade * 12);
  }

  limpar() {
    this.n = 0;
  }

  ponto(x, y, z, nx, ny, nz, r, g, b, er, eg, eb) {
    if ((this.n + 1) * 12 > this.dados.length) {
      const maior = new Float32Array(this.dados.length * 2);
      maior.set(this.dados);
      this.dados = maior;
    }
    const d = this.dados, o = this.n++ * 12;
    d[o] = x; d[o + 1] = y; d[o + 2] = z;
    d[o + 3] = nx; d[o + 4] = ny; d[o + 5] = nz;
    d[o + 6] = r; d[o + 7] = g; d[o + 8] = b;
    d[o + 9] = er; d[o + 10] = eg; d[o + 11] = eb;
  }
}

const BOTAO = C.BOTAO_JOVEM;
const linhaDe0a1 = (n) => Float64Array.from({ length: n }, (_, i) => i / (n - 1));

function perfilNormalizado(u, a, b) {
  const p = u.map((x) => x ** a * (1 - x) ** b);
  const maior = Math.max(...p);
  return p.map((x) => x / maior);
}

// Folha comprida e estreita que nasce num ponto e cresce com o tempo.
export class Folha {
  constructor({ base, direcao, elevacao, queda, comprimento, largura, cresce, fase = 0, detalhe = 1 }) {
    Object.assign(this, { base, direcao, elevacao, queda, comprimento, largura, cresce, fase });
    this.nu = Math.max(30, Math.round(55 * comprimento * detalhe));
    this.nv = 12;
    this.u = linhaDe0a1(this.nu);
    this.perfil = perfilNormalizado(this.u, 0.35, 0.9);
    this.angulos = new Float64Array(this.nu);
    this.r = new Float64Array(this.nu);
    this.h = new Float64Array(this.nu);
    this.cores = new Float32Array(this.nu * this.nv * 3);
    for (let i = 0; i < this.nu; i++) {
      for (let j = 0; j < this.nv; j++) {
        this.cores.set(C.corFolha(this.u[i], -1 + (2 * j) / (this.nv - 1)), (i * this.nv + j) * 3);
      }
    }
  }

  emitir(t, nuvem) {
    const g = smoothstep(this.cresce[0], this.cresce[1], t);
    if (g < 0.01) return;
    const { nu, nv, u, perfil, cores, base, angulos: ang, r, h } = this;
    const vento = 0.05 * Math.sin(1.3 * t + this.fase);
    const curva = mix(0.35, 1, g) * this.queda;
    for (let i = 0; i < nu; i++) ang[i] = this.elevacao - curva * u[i] ** 2 + vento * u[i];
    integrarCurva(ang, this.comprimento * g, r, h);
    const fx = Math.cos(this.direcao), fz = Math.sin(this.direcao);
    const largura = this.largura * Math.sqrt(g);
    for (let i = 0; i < nu; i++) {
      const ca = Math.cos(ang[i]), sa = Math.sin(ang[i]), w = largura * perfil[i];
      const ponta = 1.2 * (1 - g) * Math.exp(-(((u[i] - 1) / 0.08) ** 2));
      for (let j = 0; j < nv; j++) {
        const v = -1 + (2 * j) / (nv - 1), dobra = 0.3 * Math.abs(v) * w;
        const x = base[0] + r[i] * fx - v * w * fz - dobra * sa * fx;
        const y = base[1] + h[i] + dobra * ca;
        const z = base[2] + r[i] * fz + v * w * fx - dobra * sa * fz;
        const o = (i * nv + j) * 3, [lr, lg, lb] = C.FOLHA_CLARA;
        nuvem.ponto(x, y, z, sa * fx, -ca, sa * fz, cores[o], cores[o + 1], cores[o + 2],
          ponta * lr, ponta * lg, ponta * lb);
      }
    }
  }
}

// Caule em forma de tubo ao longo de uma curva de Bézier.
export class Haste {
  constructor({ pontos, raio, cresce, detalhe = 1 }) {
    Object.assign(this, { pontos, raio, cresce });
    this.ns = Math.round(180 * detalhe);
    this.na = 8;
  }

  ponto(s) {
    return bezier(...this.pontos, s);
  }

  emitir(t, nuvem) {
    const g = smoothstep(this.cresce[0], this.cresce[1], t);
    if (g < 0.01) return;
    const [hr, hg, hb] = C.HASTE, [lr, lg, lb] = C.FOLHA_CLARA;
    for (let i = 0; i < this.ns; i++) {
      const s = (g * i) / (this.ns - 1);
      const c = bezier(...this.pontos, s);
      const tg = normalizar(bezierTangente(...this.pontos, s));
      const n1 = normalizar(cross(tg, [0, 0, 1]));
      const n2 = cross(tg, n1);
      const raio = this.raio * (1 - 0.3 * s);
      const ponta = g < 0.999 ? 0.9 * Math.exp(-(((s - g) / 0.025) ** 2)) : 0;
      for (let k = 0; k < this.na; k++) {
        const a = (TAU * k) / this.na, ca = Math.cos(a), sa = Math.sin(a);
        const nx = ca * n1[0] + sa * n2[0], ny = ca * n1[1] + sa * n2[1], nz = ca * n1[2] + sa * n2[2];
        nuvem.ponto(c[0] + raio * nx, c[1] + raio * ny, c[2] + raio * nz, nx, ny, nz,
          hr, hg, hb, ponta * lr, ponta * lg, ponta * lb);
      }
    }
  }
}

// Lírio de seis pétalas que nasce botão, abre e ganha cor da base à ponta.
export class Lirio {
  constructor({ centro, eixo, comprimento, giro, surge, abre, pinta, abertura = 1, semente = 0, detalhe = 1 }) {
    Object.assign(this, { centro, comprimento, giro, surge, abre, pinta, abertura });
    this.eixo = normalizar(eixo);
    [this.e1, this.e2] = baseOrtonormal(this.eixo);
    this.nu = Math.round(120 * detalhe);
    this.nv = Math.round(48 * detalhe);
    this.u = linhaDe0a1(this.nu);
    this.perfil = perfilNormalizado(this.u, 0.55, 0.85);
    this.angulos = new Float64Array(this.nu);
    this.r = new Float64Array(this.nu);
    this.h = new Float64Array(this.nu);
    const aleatorio = criarAleatorio(semente);
    this.pintas = Array.from({ length: 6 }, () => C.sortearPintas(aleatorio));
    this.antera = Array.from({ length: 90 }, () => {
      const d = normalizar([aleatorio.normal(), aleatorio.normal(), aleatorio.normal()]);
      const raio = Math.cbrt(aleatorio.entre(0.05, 1));
      return d.map((x) => x * raio);
    });
  }

  // Calcula a cor de cada ponto das seis pétalas para a paleta escolhida.
  pintar(paleta) {
    this.paleta = paleta;
    const { nu, nv, u } = this;
    this.texturas = this.pintas.map((pintas) => {
      const tex = new Float32Array(nu * nv * 3);
      for (let i = 0; i < nu; i++) {
        for (let j = 0; j < nv; j++) {
          const v = -1 + (2 * j) / (nv - 1);
          const cor = C.corPetala(u[i], v, C.intensidadePinta(u[i], v, pintas), paleta);
          tex.set(cor, (i * nv + j) * 3);
        }
      }
      return tex;
    });
  }

  // (tamanho, abertura, até onde a cor chegou, brilho de botão novo)
  estado(t) {
    return [
      smoothstep(this.surge, this.surge + 1.4, t),
      this.abertura * smoothstep(this.abre[0], this.abre[1], t),
      mix(-0.15, 1.25, smoothstep(this.pinta[0], this.pinta[1], t)),
      1 - smoothstep(this.surge + 0.6, this.pinta[0] + 0.5, t),
    ];
  }

  emitir(t, nuvem) {
    const [tamanho, bloom, tinta, jovem] = this.estado(t);
    if (tamanho < 0.02) return;
    const { nu, nv, u, perfil, angulos: ang, r, h, paleta: p } = this;
    const loop = smoothstep(INTRO - 0.5, INTRO + 1, t);
    const base = C.tingir(p.contorno.map((c) => 0.6 * c), C.BOTAO_JOVEM, jovem);
    for (let k = 0; k < 6; k++) {
      const interna = k % 2, fase = this.giro + (k * TAU) / 6;
      const L = this.comprimento * tamanho * (interna ? 0.93 : 1);
      const largura = L * (interna ? 0.33 : 0.26) * mix(0.72, 1, bloom);
      for (let i = 0; i < nu; i++) {
        const fechada = (80 + 24 * u[i] ** 1.5) * GRAUS;
        const aberta = (50 + 6 * interna - 110 * u[i] ** 1.4) * GRAUS;
        ang[i] = mix(fechada, aberta, bloom);
      }
      integrarCurva(ang, L, r, h);
      const concha = mix(1.15, 0.35, bloom);
      const linha = { k, t, L, largura, concha, bloom, tinta, jovem, loop, base };
      for (let i = 0; i < nu; i++) this.linhaDaPetala(i, fase, linha, nuvem);
    }
    this.estames(bloom, tamanho, nuvem);
  }

  // Uma fileira da pétala (u fixo), de uma borda à outra.
  linhaDaPetala(i, fase, l, nuvem) {
    const { nv, u, perfil, angulos: ang, r, h, e1, e2, eixo: a, centro: c, paleta: p } = this;
    const ui = u[i], w = l.largura * perfil[i];
    const cf = Math.cos(fase), sf = Math.sin(fase);
    const rx = cf * e1[0] + sf * e2[0], ry = cf * e1[1] + sf * e2[1], rz = cf * e1[2] + sf * e2[2];
    const lx = cf * e2[0] - sf * e1[0], ly = cf * e2[1] - sf * e1[1], lz = cf * e2[2] - sf * e1[2];
    const ca = Math.cos(ang[i]), sa = Math.sin(ang[i]);
    const dx = -sa * rx + ca * a[0], dy = -sa * ry + ca * a[1], dz = -sa * rz + ca * a[2];
    const tx = ca * rx + sa * a[0], ty = ca * ry + sa * a[1], tz = ca * rz + sa * a[2];
    const raio = r[i] + 0.05 * l.L;
    const bx = c[0] + raio * rx + h[i] * a[0];
    const by = c[1] + raio * ry + h[i] * a[1];
    const bz = c[2] + raio * rz + h[i] * a[2];
    const pintada = 1 - smoothstep(l.tinta - 0.06, l.tinta, ui);
    const cabeca = l.tinta < 1.1 ? Math.exp(-(((ui - l.tinta) / 0.05) ** 2)) : 0;
    const fase2 = TAU * (1.4 * ui - (l.t - INTRO) / 2.5) + l.k;
    const onda = 0.3 * l.loop * pintada * spike(0.5 + 0.5 * Math.cos(fase2), 10);
    const ponta = smoothstep(0.93, 1, ui), tex = this.texturas[l.k];
    for (let j = 0; j < nv; j++) {
      const v = -1 + (2 * j) / (nv - 1), av = Math.abs(v);
      const contorno = Math.max(smoothstep(0.8, 0.96, av), ponta);
      const desenhado = contorno > 0.3 && ui < l.tinta + 0.45;
      if (!(pintada > 0.02 || l.jovem > 0.2 || desenhado)) continue;
      const babado = 0.06 * l.bloom * w * Math.sin(11 * ui + 2 * l.k) * av ** 3;
      const fora = l.concha * v * v * w + babado;
      const vx = lx + 2 * l.concha * v * dx, vy = ly + 2 * l.concha * v * dy;
      const vz = lz + 2 * l.concha * v * dz;
      let nx = ty * vz - tz * vy, ny = tz * vx - tx * vz, nz = tx * vy - ty * vx;
      const n = Math.hypot(nx, ny, nz) || 1;
      nx /= n; ny /= n; nz /= n;
      const o = (i * nv + j) * 3;
      const borda = contorno * (0.15 + 0.35 * (1 - pintada)), novo = 0.5 * l.jovem;
      nuvem.ponto(
        bx + v * w * lx + fora * dx, by + v * w * ly + fora * dy, bz + v * w * lz + fora * dz,
        nx, ny, nz,
        mix(l.base[0], tex[o], pintada), mix(l.base[1], tex[o + 1], pintada),
        mix(l.base[2], tex[o + 2], pintada),
        cabeca * p.cabeca[0] + borda * p.contorno[0] + novo * BOTAO[0] + onda * p.clara[0],
        cabeca * p.cabeca[1] + borda * p.contorno[1] + novo * BOTAO[1] + onda * p.clara[1],
        cabeca * p.cabeca[2] + borda * p.contorno[2] + novo * BOTAO[2] + onda * p.clara[2]);
    }
  }

  // Seis filetes com anteras na ponta e o pistilo no meio.
  estames(bloom, tamanho, nuvem) {
    const f = smoothstep(0.35, 0.85, bloom) * tamanho;
    if (f < 0.02) return;
    const L = this.comprimento * f, { e1, e2, eixo: a, centro: c } = this;
    const [fr, fg, fb] = C.FILETE, [ar, ag, ab] = C.ANTERA;
    const segmento = (pontos, cor, brilho) => {
      for (const q of pontos) nuvem.ponto(q[0], q[1], q[2], 0, 0, 1, ...cor, ...brilho);
    };
    for (let k = 0; k < 6; k++) {
      const fase = this.giro + ((k + 0.5) * TAU) / 6;
      const cf = Math.cos(fase), sf = Math.sin(fase);
      const rad = [0, 1, 2].map((q) => cf * e1[q] + sf * e2[q]);
      const lado = [0, 1, 2].map((q) => cf * e2[q] - sf * e1[q]);
      const fio = Array.from({ length: 70 }, (_, i) => {
        const s = i / 69, inc = (16 + 24 * s) * GRAUS;
        const sobe = Math.cos(inc) * 0.6 * L * s, abre = Math.sin(inc) * 0.6 * L * s;
        return [0, 1, 2].map((q) => c[q] + sobe * a[q] + abre * rad[q]);
      });
      const tip = fio[fio.length - 1];
      const antera = this.antera.map((b) => [0, 1, 2].map((q) => tip[q]
        + 0.085 * L * b[0] * lado[q] + 0.03 * L * (b[1] * a[q] + b[2] * rad[q])));
      segmento(fio, [fr, fg, fb], [0, 0, 0]);
      segmento(antera, [ar, ag, ab], [0.25 * ar, 0.25 * ag, 0.25 * ab]);
    }
    const pistilo = Array.from({ length: 70 }, (_, i) => {
      const s = i / 69;
      return [0, 1, 2].map((q) => c[q] + 0.68 * L * s * a[q] + 0.05 * L * s * s * e1[q]);
    });
    const topo = pistilo[pistilo.length - 1];
    const estigma = this.antera.map((b) => [0, 1, 2].map((q) => topo[q] + 0.04 * L * b[q]));
    const [gr, gg, gb] = C.GARGANTA_VERDE;
    segmento(pistilo, [fr, fg, fb], [0, 0, 0]);
    segmento(estigma, [gr, gg, gb], [0.2 * gr, 0.2 * gg, 0.2 * gb]);
  }
}
