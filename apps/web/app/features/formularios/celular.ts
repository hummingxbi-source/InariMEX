// Celular mexicano mientras se escribe. Las ladas de dos dígitos son las de las zonas
// metropolitanas (CDMX, Guadalajara y Monterrey); las demás llevan tres.
const LADAS_DE_DOS = ["55", "56", "33", "81"];

/** "5512345678" → "55 1234 5678"; "7221234567" → "722 123 4567". Quita el +52 si lo pegan. */
export function formatoCelular(texto: string): string {
  let d = texto.replace(/\D/g, "");
  if (d.length > 10 && d.startsWith("52")) d = d.slice(2);
  d = d.slice(0, 10);
  const cortes = LADAS_DE_DOS.includes(d.slice(0, 2)) ? [2, 6] : [3, 6];
  return [d.slice(0, cortes[0]), d.slice(cortes[0], cortes[1]), d.slice(cortes[1])]
    .filter(Boolean)
    .join(" ");
}

/** Dónde queda el cursor al dar formato: después de la misma cantidad de dígitos que antes. */
export function cursorTrasDigitos(texto: string, digitos: number): number {
  if (digitos === 0) return 0;
  let vistos = 0;
  for (let i = 0; i < texto.length; i++) {
    if (/\d/.test(texto[i] ?? "") && ++vistos === digitos) return i + 1;
  }
  return texto.length;
}
