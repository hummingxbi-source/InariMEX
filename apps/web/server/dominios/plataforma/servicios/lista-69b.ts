import type { RepositorioLista69b } from "../repositorios/lista-69b";

export type Lista69b = { corte: string | null; presuntos: string[]; definitivos: string[] };

const RFC = /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/;

/** El SAT lo publica en Windows-1252; con UTF-8 se perderían los RFC con Ñ. */
function aTexto(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Renglones de un CSV. Hay nombres con comas, comillas y saltos de línea. */
function* renglones(texto: string): Generator<string[]> {
  const celda = /(?:"((?:[^"]|"")*)"|([^,"\r\n]*))(,|\r?\n|$)/y;
  let renglon: string[] = [];
  while (celda.lastIndex < texto.length) {
    const inicio = celda.lastIndex;
    const m = celda.exec(texto);
    if (!m) throw new Error(`La lista 69-B tiene un renglón que no entiendo (posición ${inicio})`);
    renglon.push(m[1]?.replaceAll('""', '"') ?? m[2] ?? "");
    if (m[3] !== ",") {
      yield renglon;
      renglon = [];
    }
  }
  if (renglon.length) yield renglon;
}

/**
 * Saca los RFC presuntos y definitivos. Si el SAT cambia el formato, falla: es peor decir que una
 * empresa no está en la lista sin haberla leído bien.
 */
export function leerLista69b(bytes: ArrayBuffer): Lista69b {
  const lista: Lista69b = { corte: null, presuntos: [], definitivos: [] };
  let columnas: { rfc: number; situacion: number } | null = null;
  for (const r of renglones(aTexto(bytes))) {
    if (!columnas) {
      lista.corte ??= r[0]?.match(/actualizada al (\d{1,2} de [a-z]+ de \d{4})/i)?.[1] ?? null;
      const rfc = r.findIndex((c) => c.trim() === "RFC");
      const situacion = r.findIndex((c) => /^situaci[oó]n del contribuyente$/i.test(c.trim()));
      if (rfc >= 0 && situacion >= 0) columnas = { rfc, situacion };
      continue;
    }
    const rfc = r[columnas.rfc]?.trim().toUpperCase() ?? "";
    // El SAT tapa algunos con XXXX.
    if (!RFC.test(rfc)) continue;
    const situacion = r[columnas.situacion]?.trim().toLowerCase();
    if (situacion === "definitivo") lista.definitivos.push(rfc);
    else if (situacion === "presunto") lista.presuntos.push(rfc);
    else if (situacion !== "desvirtuado" && situacion !== "sentencia favorable") {
      throw new Error("La lista 69-B trae una situación desconocida");
    }
  }
  if (!columnas) throw new Error("La lista 69-B no trae las columnas esperadas");
  return lista;
}

/** Trae la lista si cambió. Devuelve cuántos RFC quedaron, o null si es la misma. */
export async function actualizarLista69b(repo: RepositorioLista69b): Promise<number | null> {
  const descarga = await repo.descargar(await repo.version());
  if (!descarga) {
    await repo.sinCambios();
    return null;
  }
  return repo.guardar({ etag: descarga.etag, ...leerLista69b(descarga.bytes) });
}
