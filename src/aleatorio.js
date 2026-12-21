// Números aleatórios com semente: a mesma semente sempre gera o mesmo arranjo.

export function criarAleatorio(semente) {
  let estado = semente >>> 0;
  const proximo = () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    proximo,
    entre: (a, b) => a + (b - a) * proximo(),
    escolher: (lista) => lista[Math.floor(proximo() * lista.length)],
    normal: () => {
      const u = Math.max(proximo(), 1e-9);
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * proximo());
    },
  };
}

export const sementeNova = () => Math.floor(Math.random() * 1e9);
