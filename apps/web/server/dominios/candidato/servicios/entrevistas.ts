import { z } from "zod";
import { NoEncontrado } from "../../../nucleo";
import type { RepositorioEntrevistasDelCandidato } from "../repositorios/entrevistas";
import type { DatosDeLaEntrevista } from "../tipos";

/**
 * RF-43 y RF-99 · Las entrevistas del candidato: verlas todas y contestar (D-182). La base valida de
 * quién es, si todavía se puede y si hay una pausa.
 */

/**
 * En qué va, dicho para el candidato. "paso" junta lo que ya sucedió: que la empresa haya anotado que
 * no llegó no se le manda, porque eso se queda en el proceso de la empresa (SEGURIDAD-EMPRESAS, 5).
 */
export type MomentoDeEntrevista =
  | "por_confirmar"
  | "confirmada"
  | "espera_otra_hora"
  | "en_pausa"
  | "cancelada"
  | "paso";

export type EntrevistaDelCandidato = Omit<DatosDeLaEntrevista, "estado" | "enPausa"> & {
  momento: MomentoDeEntrevista;
};

function momentoDe(e: DatosDeLaEntrevista, ahora: number): MomentoDeEntrevista {
  if (e.estado === "cancelada") return "cancelada";
  if (e.estado === "realizada" || e.estado === "no_se_presento") return "paso";
  if (e.estado === "cambio_pedido") return "espera_otra_hora";
  const inicia = Date.parse(e.iniciaEn);
  // Sin confirmar, a la hora de inicio ya no se puede. Confirmada, sigue a la vista mientras dura.
  if (e.estado === "propuesta" && inicia <= ahora) return "paso";
  if (inicia + e.duracionMin * 60_000 <= ahora) return "paso";
  if (e.enPausa) return "en_pausa";
  return e.estado === "propuesta" ? "por_confirmar" : "confirmada";
}

/** Lo que manda el formulario de una entrevista. */
export const esquemaRespuestaEntrevista = z.object({
  entrevistaId: z.uuid({ error: "No encontramos esa entrevista" }),
  respuesta: z.enum(["confirmada", "cambio_pedido", "cancelada"], {
    error: "No reconocemos esa respuesta",
  }),
  nota: z
    .string()
    .trim()
    .max(300, { error: "Puedes escribir hasta 300 letras" })
    .transform((t) => t || null)
    .nullable()
    .default(null),
});
export type RespuestaEntrevista = z.output<typeof esquemaRespuestaEntrevista>;

export function crearServicioEntrevistasDelCandidato({
  repo,
}: {
  repo: RepositorioEntrevistasDelCandidato;
}) {
  /** Primero las que vienen, de la más próxima a la más lejana; abajo, las que ya terminaron. */
  async function deLaPostulacion(
    postulacionId: string,
    ahora = Date.now(),
  ): Promise<EntrevistaDelCandidato[]> {
    const todas = (await repo.deLaPostulacion(postulacionId)).map(({ estado, enPausa, ...e }) => ({
      ...e,
      momento: momentoDe({ ...e, estado, enPausa }, ahora),
    }));
    const terminada = (e: EntrevistaDelCandidato) =>
      e.momento === "cancelada" || e.momento === "paso";
    return todas.sort(
      (a, b) =>
        Number(terminada(a)) - Number(terminada(b)) ||
        Date.parse(a.iniciaEn) - Date.parse(b.iniciaEn),
    );
  }

  return {
    deLaPostulacion,

    /** La próxima por confirmar entre esas postulaciones, para el Inicio. Se revisan tres. */
    async porConfirmar(
      postulacionIds: string[],
      ahora = Date.now(),
    ): Promise<{ postulacionId: string; iniciaEn: string } | null> {
      const listas = await Promise.all(
        postulacionIds
          .slice(0, 3)
          .map(async (postulacionId) =>
            (await deLaPostulacion(postulacionId, ahora))
              .filter((e) => e.momento === "por_confirmar")
              .map((e) => ({ postulacionId, iniciaEn: e.iniciaEn })),
          ),
      );
      return (
        listas.flat().sort((a, b) => Date.parse(a.iniciaEn) - Date.parse(b.iniciaEn))[0] ?? null
      );
    },

    /**
     * Confirmar, pedir otra hora o cancelar. Una ajena o inexistente da 404. "ya_cambio": la empresa la
     * movió o ya pasó la hora. "en_pausa": no se comparte el contacto ni se acude.
     */
    async responder({
      entrevistaId,
      respuesta,
      nota,
    }: RespuestaEntrevista): Promise<"hecho" | "ya_cambio" | "en_pausa"> {
      // La nota es para pedir otra hora; en lo demás no se guarda.
      const r = await repo.responder(
        entrevistaId,
        respuesta,
        respuesta === "cambio_pedido" ? nota : null,
      );
      if (r.ok) return "hecho";
      if (r.motivo === "sin_permiso") throw new NoEncontrado();
      return r.motivo === "empresa_pausada" ? "en_pausa" : "ya_cambio";
    },
  };
}
