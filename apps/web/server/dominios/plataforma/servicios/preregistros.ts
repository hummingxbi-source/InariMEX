import { esquemaPreregistro } from "@inarimex/esquemas";
import { EntradaInvalida } from "../../../nucleo";
import type { Preregistro, RepositorioPreregistros } from "../repositorios/preregistros";
import { ResolucionRechazada } from "../repositorios/verificacion";

const COLUMNAS = ["numero", "tipo", "correo", "sector"] as const;
const MAXIMO_RENGLONES = 20_000;
const LINEAS_CON_ERROR = 5;

const malo = (archivo: string) => new EntradaInvalida({ archivo });

/** Un CSV de Excel o de D1: comas o punto y coma, con o sin comillas. */
export function leerCsv(texto: string): { linea: number; celdas: string[] }[] {
  const limpio = texto.replace(/^\uFEFF/, "");
  const separador = /^[^\r\n]*;/.test(limpio) ? ";" : ",";
  const renglones: { linea: number; celdas: string[] }[] = [];
  let celdas: string[] = [];
  let celda = "";
  let entreComillas = false;
  let linea = 1;
  let inicio = 1;
  const cerrar = () => {
    celdas.push(celda.trim());
    if (celdas.some((c) => c !== "")) renglones.push({ linea: inicio, celdas });
    celdas = [];
    celda = "";
  };
  for (let i = 0; i < limpio.length; i++) {
    const c = limpio[i];
    if (c === "\n") linea++;
    if (entreComillas) {
      if (c !== '"') celda += c;
      else if (limpio[i + 1] === '"') {
        celda += '"';
        i++;
      } else entreComillas = false;
    } else if (c === '"' && celda.trim() === "") {
      celda = "";
      entreComillas = true;
    } else if (c === separador) {
      celdas.push(celda.trim());
      celda = "";
    } else if (c === "\n") {
      cerrar();
      inicio = linea;
    } else if (c !== "\r") celda += c;
  }
  if (entreComillas) throw malo("Al archivo le falta cerrar unas comillas. Expórtalo otra vez.");
  cerrar();
  return renglones;
}

const sinAcentos = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

export function leerPreregistros(texto: string): Preregistro[] {
  const [encabezado, ...renglones] = leerCsv(texto);
  const nombres = encabezado?.celdas.map(sinAcentos) ?? [];
  const faltan = COLUMNAS.filter((columna) => !nombres.includes(columna));
  if (faltan.length > 0) {
    throw malo(`Al archivo le falta la columna ${faltan.join(", ")}. Va en el primer renglón.`);
  }
  if (renglones.length === 0) throw malo("El archivo no trae ningún registro.");
  if (renglones.length > MAXIMO_RENGLONES) {
    throw malo("El archivo trae más de 20,000 registros. Divídelo en varios.");
  }

  const filas: Preregistro[] = [];
  const errores: string[] = [];
  for (const { linea, celdas } of renglones) {
    const fila = Object.fromEntries(COLUMNAS.map((c) => [c, celdas[nombres.indexOf(c)] ?? ""]));
    const r = esquemaPreregistro.safeParse(fila);
    if (r.success) filas.push(r.data);
    // Sin el dato: es personal y el error puede acabar en una captura.
    else errores.push(`línea ${linea} (${String(r.error.issues[0]?.path[0])})`);
  }
  if (errores.length > 0) {
    const mas = errores.length - LINEAS_CON_ERROR;
    const lista = errores.slice(0, LINEAS_CON_ERROR).join(", ");
    throw malo(`No importé nada. Revisa: ${lista}${mas > 0 ? ` y ${mas} más` : ""}.`);
  }
  return filas;
}

/** Pasar los pre-registros de la landing a la app (RF-84). */
export function crearServicioPreregistros(repo: RepositorioPreregistros) {
  return {
    resumen: () => repo.resumen(),
    numeroDe: (cuentaId: string) => repo.numeroDe(cuentaId),
    vaciar: () => repo.vaciar(),

    async importar(archivo: Uint8Array) {
      let texto: string;
      try {
        texto = new TextDecoder("utf-8", { fatal: true }).decode(archivo);
      } catch {
        throw malo("No pude leer el archivo. Guárdalo como CSV UTF-8.");
      }
      const filas = leerPreregistros(texto);
      try {
        const { nuevos, reconocidos } = await repo.importar(filas);
        return { nuevos, reconocidos, repetidos: filas.length - nuevos };
      } catch (error) {
        if (error instanceof ResolucionRechazada && error.pista === "numero_repetido") {
          throw malo("No importé nada: un mismo número aparece con dos correos distintos.");
        }
        throw error;
      }
    },
  };
}
