/** D-048 · Cuántas empresas abrieron su CV en los últimos 7 días. Nunca se dice cuáles. */
export function cuantasVieronTuCv(empresas: number): string {
  if (empresas === 0) return "Ninguna empresa vio tu CV esta semana.";
  if (empresas === 1) return "1 empresa vio tu CV esta semana.";
  return `${empresas} empresas vieron tu CV esta semana.`;
}
