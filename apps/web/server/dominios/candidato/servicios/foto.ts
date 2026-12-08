import { EntradaInvalida, NoEncontrado } from "../../../nucleo";
import type { RepositorioFoto, TipoFoto } from "../repositorios/foto";

/**
 * Reglas de la foto del CV (RF-11). La foto llega ya recortada y comprimida por el navegador;
 * aquí se vuelve a revisar: tamaño y que de verdad sea WebP o JPEG (por sus primeros bytes, no
 * por lo que diga el navegador).
 */
export const TAMANO_MAXIMO_FOTO = 2 * 1024 * 1024;

const MENSAJE_FORMATO = "Esa imagen no la pudimos leer. Prueba con otra foto.";

/** Identifica el formato por su firma. Devuelve null si no es WebP ni JPEG. */
export function formatoDeImagen(bytes: Uint8Array): TipoFoto | null {
  const ascii = (inicio: number, fin: number) =>
    String.fromCharCode(...bytes.subarray(inicio, fin));
  if (bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return "jpg";
  return null;
}

export function crearServicioFoto({ repo }: { repo: RepositorioFoto }) {
  return {
    async guardar(candidatoId: string, bytes: Uint8Array) {
      if (bytes.length === 0) throw new EntradaInvalida({ foto: "Elige una foto." });
      if (bytes.length > TAMANO_MAXIMO_FOTO) {
        throw new EntradaInvalida({ foto: "La foto pesa demasiado. Prueba con otra." });
      }
      const tipo = formatoDeImagen(bytes);
      if (!tipo) throw new EntradaInvalida({ foto: MENSAJE_FORMATO });
      await repo.guardar(candidatoId, bytes, tipo);
    },

    /** Solo lee la ruta que guardó la base para ese candidato: nunca una que mande el navegador. */
    async leer(rutaGuardada: string | null) {
      if (!rutaGuardada) throw new NoEncontrado();
      const foto = await repo.leer(rutaGuardada);
      if (!foto) throw new NoEncontrado();
      return foto;
    },

    quitar: (candidatoId: string) => repo.quitar(candidatoId),
  };
}

export type ServicioFoto = ReturnType<typeof crearServicioFoto>;
