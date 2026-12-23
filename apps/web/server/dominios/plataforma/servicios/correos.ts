import { armarCorreo } from "@inarimex/correos";
import type { Correo } from "../../../nucleo/correo";
import type { CorreoTomado, RepositorioCorreos } from "../repositorios/correo-outbox";

/** Con 10 s de espera máxima por correo, un lote cabe en los 10 minutos que la base lo aparta. */
const LOTE = 20;

export type Resultado = { enviados: number; fallidos: number };

/** Vacía un lote de la cola. Un correo que falla no detiene a los demás. */
export async function vaciarCorreos(
  repositorio: Pick<RepositorioCorreos, "tomar" | "enviado" | "fallido">,
  correo: Correo,
): Promise<Resultado> {
  const resultado: Resultado = { enviados: 0, fallidos: 0 };
  for (const c of await repositorio.tomar(LOTE)) {
    const urlBaja = enlaceDeBaja(c, correo.urlApp);
    const armado = armarCorreo(c.tipo, c.datos, correo.urlApp, urlBaja);
    const envio =
      armado && c.correo
        ? await correo.enviar({ id: c.id, para: c.correo, urlBaja, ...armado })
        : { ok: false as const, error: "datos_incompletos", definitivo: true };
    if (envio.ok) {
      resultado.enviados++;
      await repositorio.enviado(c.id, envio.proveedorId);
    } else {
      resultado.fallidos++;
      console.error("correo_fallo", { id: c.id, tipo: c.tipo, error: envio.error });
      await repositorio.fallido(c.id, envio.error, envio.definitivo);
    }
  }
  return resultado;
}

const enlaceDeBaja = (c: CorreoTomado, urlApp: string) =>
  c.baja ? new URL(`/avisos/baja/${c.baja}`, urlApp).href : undefined;
