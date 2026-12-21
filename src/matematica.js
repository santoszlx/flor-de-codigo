// Funções matemáticas pequenas usadas pelo desenho inteiro.
// Vetores são arrays [x, y, z]; matrizes 3x3 são arrays de 9 números por linha.

export const TAU = Math.PI * 2;
export const GRAUS = Math.PI / 180;

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;

export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// Pico estreito: só fica perto de 1 quando x está perto de 1.
export const spike = (x, nitidez) => Math.pow(clamp(x, 0, 1), nitidez);

export const somar = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const subtrair = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const escalar = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

export function normalizar(a) {
  const n = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
}

// Matriz que gira `angulo` radianos em volta de `eixo`.
export function rotacao(eixo, angulo) {
  const [x, y, z] = normalizar(eixo);
  const c = Math.cos(angulo), s = Math.sin(angulo), k = 1 - c;
  return [
    c + x * x * k, x * y * k - z * s, x * z * k + y * s,
    y * x * k + z * s, c + y * y * k, y * z * k - x * s,
    z * x * k - y * s, z * y * k + x * s, c + z * z * k,
  ];
}

export function multiplicar(a, b) {
  const m = new Array(9);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      m[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
    }
  }
  return m;
}

export const aplicar = (m, v) => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];

// Dois vetores perpendiculares ao eixo e entre si.
export function baseOrtonormal(eixo) {
  const a = normalizar(eixo);
  const apoio = Math.abs(a[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const e1 = normalizar(cross(apoio, a));
  return [e1, cross(a, e1)];
}

// Ponto de uma curva de Bézier cúbica para s entre 0 e 1.
export function bezier(p0, p1, p2, p3, s) {
  const m = 1 - s;
  const a = m * m * m, b = 3 * m * m * s, c = 3 * m * s * s, d = s * s * s;
  return [0, 1, 2].map((i) => a * p0[i] + b * p1[i] + c * p2[i] + d * p3[i]);
}

// Derivada da curva de Bézier (a direção em que ela anda).
export function bezierTangente(p0, p1, p2, p3, s) {
  const m = 1 - s;
  return [0, 1, 2].map((i) =>
    3 * m * m * (p1[i] - p0[i]) + 6 * m * s * (p2[i] - p1[i]) + 3 * s * s * (p3[i] - p2[i]));
}

// Percorre uma curva plana andando, a cada passo, na direção do ângulo.
// Escreve em r e h quanto a curva já andou para fora e para cima.
export function integrarCurva(angulos, comprimento, r, h) {
  const n = angulos.length;
  const passo = comprimento / Math.max(n - 1, 1);
  r[0] = 0;
  h[0] = 0;
  for (let i = 1; i < n; i++) {
    const meio = (angulos[i] + angulos[i - 1]) / 2;
    r[i] = r[i - 1] + Math.cos(meio) * passo;
    h[i] = h[i - 1] + Math.sin(meio) * passo;
  }
}
