import { type Pendiente, TAMANO_MAXIMO_DOCUMENTO } from "../../../server/dominios/empresa";
import { EntradaInvalida } from "../../../server/nucleo";

// Lo que comparten las pantallas que reciben documentos de verificación.

/** La pantalla de cada cosa que falta, en el orden de las etapas (D-073). */
export const RUTA_PENDIENTE: Record<Pendiente, string> = {
  domicilio: "/empresa/verificacion/domicilio",
  fiscales: "/empresa/verificacion",
  contacto: "/empresa/verificacion/contacto",
  identificacion: "/empresa/verificacion/identificacion",
};

/** Lee el formulario, pero corta antes si anuncia pesar más que sus `archivos` juntos. */
export async function formularioConArchivos(request: Request, archivos: number) {
  const largo = Number(request.headers.get("Content-Length") ?? "0");
  if (largo > archivos * TAMANO_MAXIMO_DOCUMENTO + 64 * 1024) {
    throw new EntradaInvalida({ formulario: "El archivo pesa más de 10 MB. Sube uno más ligero." });
  }
  return request.formData();
}

/** Los bytes de un archivo, o null si no eligió ninguno. */
export async function archivoDe(formulario: FormData, campo: string): Promise<Uint8Array | null> {
  const archivo = formulario.get(campo);
  if (!(archivo instanceof Blob) || archivo.size === 0) return null;
  if (archivo.size > TAMANO_MAXIMO_DOCUMENTO) {
    throw new EntradaInvalida({ [campo]: "El archivo pesa más de 10 MB. Sube uno más ligero." });
  }
  return new Uint8Array(await archivo.arrayBuffer());
}
