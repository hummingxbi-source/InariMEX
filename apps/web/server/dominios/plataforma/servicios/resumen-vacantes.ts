/** De sobra para 50,000 candidatos. Si se llega aquí, algo no avanza. */
const VUELTAS = 500;

/** La base revisa a una parte de los candidatos cada vez, hasta que ya no queda nadie. */
export async function resumirATodos(resumir: () => Promise<number>): Promise<number> {
  let revisados = 0;
  for (let vuelta = 0; vuelta < VUELTAS; vuelta++) {
    const parte = await resumir();
    if (parte === 0) return revisados;
    revisados += parte;
  }
  throw new Error("El resumen de vacantes no termina");
}
