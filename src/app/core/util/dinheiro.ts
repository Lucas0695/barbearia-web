/** 0.1 + 0.2 da 0.30000000000000004; o backend exige que a soma bata no centavo. */
export function centavos(valor: number): number {
  return Math.round(valor * 100) / 100;
}
