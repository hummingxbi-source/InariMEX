import type { RepositorioLimpieza } from "../repositorios/limpieza";

/** Tope por corrida; lo que falte se borra al día siguiente. */
const TANDAS = 20;

export type ResultadoLimpieza = {
  archivos: number;
  empresas: number;
  fallidas: number;
  /** Falso si quedaron archivos por borrar. */
  completa: boolean;
};

/**
 * Primero los archivos y después las empresas. Si un archivo no se puede borrar, su empresa se queda
 * hasta que se logre: la base lo revisa.
 */
export async function limpiarDatos(
  repo: Omit<RepositorioLimpieza, "olvidar">,
): Promise<ResultadoLimpieza> {
  let archivos = 0;
  let completa = false;
  for (let tanda = 0; tanda < TANDAS; tanda++) {
    const lista = await repo.porLimpiar();
    if (lista.length === 0) {
      completa = true;
      break;
    }
    const porBucket = new Map<string, string[]>();
    for (const { bucket, ruta } of lista) {
      porBucket.set(bucket, [...(porBucket.get(bucket) ?? []), ruta]);
    }
    let borrados = 0;
    for (const [bucket, rutas] of porBucket) {
      try {
        borrados += await repo.quitar(bucket, rutas);
      } catch (error) {
        console.error("limpieza_archivos", error);
      }
    }
    archivos += borrados;
    // La misma lista volvería a salir: mejor intentarlo mañana.
    if (borrados === 0) break;
  }
  const { empresas, fallidas } = await repo.terminar(archivos);
  return { archivos, empresas, fallidas, completa };
}
