// Câmera, z-buffer em grade de caracteres, carimbo dos caracteres e desfoque.

import { GRAUS, cross, normalizar, subtrair } from './matematica.js';

export const RAMPA = ' .,:;-=+*#%@';
export const FONTE_MONO = '"Cascadia Mono", "JetBrains Mono", Consolas, "DejaVu Sans Mono", Menlo, monospace';
export const LUZ = normalizar([-0.45, 0.7, 0.55]);

// Curva de tom: valores altos encostam no branco sem estourar.
export const tom = (x) => 1 - Math.exp(-1.2 * x);

export class Camera {
  // Escolhe a distância para a caixa `limites` caber no painel largura x altura.
  enquadrar(limites, largura, altura, campoGraus = 40) {
    const { min, max } = limites;
    const tg = Math.tan((campoGraus * GRAUS) / 2);
    const meiaAltura = ((max[1] - min[1]) / 2) * 1.12;
    const meiaLargura = ((max[0] - min[0]) / 2) * 1.14;
    const distancia = Math.max(meiaAltura / tg, meiaLargura / (tg * (largura / altura))) + max[2];
    const centro = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, 0];
    this.olho = [centro[0], centro[1] - 0.3, distancia];
    this.frente = normalizar(subtrair(centro, this.olho));
    this.direita = normalizar(cross(this.frente, [0, 1, 0]));
    this.cima = cross(this.direita, this.frente);
    this.foco = altura / 2 / tg;
    this.cx = largura / 2;
    this.cy = altura / 2;
  }
}

// Z-buffer com sub x sub amostras por caractere, para bordas suaves.
export class Grade {
  constructor(colunas, linhas, sub = 2) {
    Object.assign(this, { colunas, linhas, sub });
    const amostras = colunas * sub * linhas * sub;
    this.profundidade = new Float32Array(amostras);
    this.amostras = new Float32Array(amostras * 3);
    this.celula = new Float32Array(colunas * linhas * 3);
    this.cobertura = new Float32Array(colunas * linhas);
  }

  limpar() {
    this.profundidade.fill(Infinity);
  }

  // Fica com o ponto mais próximo da câmera em cada amostra.
  escrever(sx, sy, z, r, g, b) {
    const largura = this.colunas * this.sub;
    if (sx < 0 || sy < 0 || sx >= largura || sy >= this.linhas * this.sub) return;
    const i = sy * largura + sx;
    if (z >= this.profundidade[i]) return;
    this.profundidade[i] = z;
    this.amostras[i * 3] = r;
    this.amostras[i * 3 + 1] = g;
    this.amostras[i * 3 + 2] = b;
  }

  // Média das amostras de cada célula e fração da célula que está coberta.
  reduzir() {
    const { colunas, linhas, sub } = this, largura = colunas * sub, peso = 1 / (sub * sub);
    for (let y = 0; y < linhas; y++) {
      for (let x = 0; x < colunas; x++) {
        let r = 0, g = 0, b = 0, cobertas = 0;
        for (let dy = 0; dy < sub; dy++) {
          for (let dx = 0; dx < sub; dx++) {
            const i = (y * sub + dy) * largura + x * sub + dx;
            if (this.profundidade[i] === Infinity) continue;
            cobertas++;
            r += this.amostras[i * 3];
            g += this.amostras[i * 3 + 1];
            b += this.amostras[i * 3 + 2];
          }
        }
        const c = y * colunas + x;
        this.cobertura[c] = cobertas * peso;
        this.celula[c * 3] = r * peso;
        this.celula[c * 3 + 1] = g * peso;
        this.celula[c * 3 + 2] = b * peso;
      }
    }
  }
}

// Desenho de cada caractere da rampa, do mais vazio ao mais cheio.
export class Atlas {
  constructor(largura, altura, rampa = RAMPA) {
    const tela = document.createElement('canvas');
    tela.width = largura * rampa.length;
    tela.height = altura;
    const ctx = tela.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${Math.round(altura * 1.2)}px ${FONTE_MONO}`;
    [...rampa].forEach((c, i) => ctx.fillText(c, i * largura + largura / 2, altura / 2 + 0.5));
    const px = ctx.getImageData(0, 0, tela.width, altura).data;
    const mascaras = [...rampa].map((_, i) => {
      const m = new Float32Array(largura * altura);
      for (let y = 0; y < altura; y++) {
        for (let x = 0; x < largura; x++) m[y * largura + x] = px[(y * tela.width + i * largura + x) * 4 + 3] / 255;
      }
      return m;
    });
    const tinta = mascaras.map((m) => m.reduce((a, b) => a + b, 0));
    this.mascaras = mascaras.map((m, i) => [m, tinta[i]]).sort((a, b) => a[1] - b[1]).map(([m]) => m);
    Object.assign(this, { largura, altura, n: rampa.length });
  }

  // Carimba um caractere por célula em `pixels` (Uint32Array RGBA da camada).
  carimbar(cor, nivel, colunas, linhas, pixels, larguraCamada) {
    pixels.fill(0xff000000);
    const { largura: cl, altura: ca, mascaras, n } = this;
    for (let y = 0; y < linhas; y++) {
      for (let x = 0; x < colunas; x++) {
        const c = y * colunas + x, indice = Math.round(nivel[c] * (n - 1));
        if (indice <= 0) continue;
        const m = mascaras[indice];
        const r = 255 * tom(2 * cor[c * 3]), g = 255 * tom(2 * cor[c * 3 + 1]);
        const b = 255 * tom(2 * cor[c * 3 + 2]);
        for (let py = 0; py < ca; py++) {
          const linha = (y * ca + py) * larguraCamada + x * cl;
          for (let px = 0; px < cl; px++) {
            const k = m[py * cl + px];
            if (k > 0.03) pixels[linha + px] = 0xff000000 | ((b * k) << 16) | ((g * k) << 8) | (r * k);
          }
        }
      }
    }
  }
}

// Desfoque de caixa (soma corrida) numa imagem de 3 canais, em linhas ou colunas.
function caixa(origem, destino, linhas, comprimento, salto, passo, raio) {
  const divisor = 2 * raio + 1;
  for (let l = 0; l < linhas; l++) {
    const base = l * salto;
    for (let c = 0; c < 3; c++) {
      let soma = 0;
      for (let k = 0; k <= raio && k < comprimento; k++) soma += origem[(base + k * passo) * 3 + c];
      for (let i = 0; i < comprimento; i++) {
        destino[(base + i * passo) * 3 + c] = soma / divisor;
        if (i + raio + 1 < comprimento) soma += origem[(base + (i + raio + 1) * passo) * 3 + c];
        if (i - raio >= 0) soma -= origem[(base + (i - raio) * passo) * 3 + c];
      }
    }
  }
}

// Duas passadas de caixa nos dois eixos ficam bem perto de um desfoque gaussiano.
export function borrar(imagem, temporario, colunas, linhas, raio, passadas = 2) {
  for (let p = 0; p < passadas; p++) {
    caixa(imagem, temporario, linhas, colunas, colunas, 1, raio);
    caixa(temporario, imagem, colunas, linhas, 1, colunas, raio);
  }
  return imagem;
}
