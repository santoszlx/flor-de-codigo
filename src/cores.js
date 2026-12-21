// Paletas e texturas de cor das pétalas e folhas.

import { mix, smoothstep } from './matematica.js';

export const rgb = (hexa) => [1, 3, 5].map((i) => parseInt(hexa.slice(i, i + 2), 16) / 255);

// Cada paleta muda só a pétala; folhas, hastes e miolo continuam iguais.
const PALETAS_HEX = {
  rosa: { nome: 'Rosa', clara: '#fbe1ee', media: '#f075a8', funda: '#c4286c',
    pinta: '#5e0827', nervura: '#ffd6e7', contorno: '#fff0f7', cabeca: '#ffc2dc' },
  branco: { nome: 'Branco', clara: '#ffffff', media: '#f7f2ea', funda: '#e6d8c2',
    pinta: '#b0645a', nervura: '#fffaf0', contorno: '#ffffff', cabeca: '#fff3e0' },
  amarelo: { nome: 'Amarelo', clara: '#fff6c4', media: '#ffd84a', funda: '#f0a218',
    pinta: '#7a3c0c', nervura: '#fff1a8', contorno: '#fffbe2', cabeca: '#ffe68a' },
  laranja: { nome: 'Laranja', clara: '#ffdcb4', media: '#ff8e3a', funda: '#e0501a',
    pinta: '#3a1006', nervura: '#ffc898', contorno: '#ffe8d0', cabeca: '#ffb37a' },
  lilas: { nome: 'Lilás', clara: '#f2e4ff', media: '#ba8df0', funda: '#7c3ec4',
    pinta: '#331060', nervura: '#e7d4ff', contorno: '#f8f0ff', cabeca: '#d9bdff' },
  vermelho: { nome: 'Vermelho', clara: '#ffd2d2', media: '#f0464e', funda: '#b0101e',
    pinta: '#3c0206', nervura: '#ffb2b6', contorno: '#ffe6e6', cabeca: '#ff9ca2' },
};

export const PALETAS = Object.fromEntries(Object.entries(PALETAS_HEX).map(([chave, p]) => {
  const cores = Object.fromEntries(
    Object.entries(p).filter(([k]) => k !== 'nome').map(([k, v]) => [k, rgb(v)]));
  const fumaca = cores.funda.map((c, i) => mix(c, [0.42, 0.3, 0.36][i], 0.55) * 0.95);
  return [chave, { ...cores, fumaca, nome: p.nome, amostra: p.media }];
}));

export const GARGANTA = rgb('#f1efcb');
export const GARGANTA_VERDE = rgb('#a9d98b');
export const BOTAO_JOVEM = rgb('#f3fff0');
export const FOLHA_ESCURA = rgb('#2c6a36');
export const FOLHA = rgb('#5ea957');
export const FOLHA_CLARA = rgb('#b7e394');
export const HASTE = rgb('#4d9a4c');
export const FILETE = rgb('#eaf3d2');
export const ANTERA = rgb('#c55620');

// Puxa `cor` na direção de `alvo`; peso 0 não muda nada, 1 troca toda.
export const tingir = (cor, alvo, peso) => cor.map((c, i) => mix(c, alvo[i], peso));

// Cor de um ponto (u, v) da pétala: u vai da base à ponta, v de borda a borda.
export function corPetala(u, v, pinta, p) {
  const a = Math.abs(v);
  let miolo = (1 - a ** 1.6) * smoothstep(0.08, 0.45, u);
  miolo *= 1 - 0.35 * smoothstep(0.75, 1, u);
  let cor = tingir(p.clara, p.media, smoothstep(0, 0.5, miolo));
  cor = tingir(cor, p.funda, smoothstep(0.45, 1, miolo));
  const nervura = Math.exp(-((v / 0.07) ** 2)) * smoothstep(0.05, 0.3, u);
  cor = tingir(cor, p.nervura, 0.8 * nervura * (1 - u));
  const fundo = tingir(GARGANTA, GARGANTA_VERDE, smoothstep(0.12, 0, u));
  cor = tingir(cor, fundo, smoothstep(0.3, 0, u));
  cor = tingir(cor, p.pinta, 0.85 * pinta);
  return tingir(cor, p.contorno, 0.75 * smoothstep(0.86, 1, a));
}

// Pintas escuras sorteadas no miolo da pétala, como no lírio-oriental.
export function sortearPintas(aleatorio, quantidade = 26) {
  return Array.from({ length: quantidade }, () => ({
    u: aleatorio.entre(0.12, 0.62),
    v: aleatorio.entre(-0.55, 0.55),
    raio: aleatorio.entre(0.016, 0.036),
  }));
}

export function intensidadePinta(u, v, pintas) {
  let maior = 0;
  for (const p of pintas) {
    const du = u - p.u, dv = (v - p.v) * 0.3;
    const d2 = (du * du + dv * dv) / (p.raio * p.raio);
    if (d2 < 9) maior = Math.max(maior, Math.exp(-d2));
  }
  return Math.min(1, 1.5 * maior);
}

// Verde com nervura clara e listras finas ao longo da folha.
export function corFolha(u, v) {
  let cor = tingir(FOLHA_ESCURA, FOLHA, smoothstep(0, 0.6, u));
  cor = tingir(cor, FOLHA_CLARA, 0.5 * smoothstep(0.55, 1, u));
  const listras = 0.8 + 0.1 * (1 + Math.cos(v * Math.PI * 7));
  cor = cor.map((c) => c * listras);
  cor = tingir(cor, FOLHA_CLARA, 0.55 * Math.exp(-((v / 0.12) ** 2)));
  return tingir(cor, FOLHA_CLARA, 0.45 * smoothstep(0.8, 1, Math.abs(v)));
}
