// RF-30 · Las páginas de una lista de vacantes (D-181).

export type Pagina<V> = {
  /** Con qué cursor se pidió, o null si es la primera. */
  pagina: string | null;
  vacantes: V[];
  siguiente: string | null;
};

/**
 * Agrega la página que llegó. Al guardar una vacante, React Router vuelve a pedir la última: esa se
 * cambia por la nueva en vez de repetirse.
 */
export function juntarPaginas<V>(antes: Pagina<V>[], llegada: Pagina<V>): Pagina<V>[] {
  if (llegada.pagina === null) return antes;
  const lugar = antes.findIndex((p) => p.pagina === llegada.pagina);
  return lugar < 0 ? [...antes, llegada] : antes.with(lugar, llegada);
}

/** La misma búsqueda, en la página que sigue. */
export function direccionDePagina(busqueda: string, siguiente: string): string {
  const datos = new URLSearchParams(busqueda);
  datos.set("despues", siguiente);
  return `/candidato/vacantes?${datos}`;
}
