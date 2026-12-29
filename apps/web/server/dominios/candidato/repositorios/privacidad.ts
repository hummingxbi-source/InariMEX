import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";

/**
 * Quién ve el CV (D-048, D-188) con el token del candidato. Las tablas no se leen directo: cada función
 * de la base saca a la persona de la sesión.
 */
const esquemaEmpresa = z.object({ id: z.string(), nombre: z.string(), municipio: z.string() });
export type EmpresaParaOcultar = z.output<typeof esquemaEmpresa>;

const esquemaPregunta = z.enum(["preguntar", "oculto"]).nullable();
/** 'preguntar': sigue visible. 'oculto': ya no sale en la base de talentos por no contestar. */
export type PreguntaDeBusqueda = z.output<typeof esquemaPregunta>;

export type RechazoOcultar = "no_existe" | "demasiadas";

export type RepositorioPrivacidad = {
  ocultas(): Promise<EmpresaParaOcultar[]>;
  buscarEmpresas(texto: string): Promise<EmpresaParaOcultar[]>;
  ocultarA(empresaId: string): Promise<"hecho" | RechazoOcultar>;
  mostrarA(empresaId: string): Promise<void>;
  /** Cuántas empresas abrieron su CV en los últimos 7 días. */
  cuantasLoVieron(): Promise<number>;
  pregunta(): Promise<PreguntaDeBusqueda>;
  responderSiBusca(sigue: boolean): Promise<void>;
};

export function crearRepositorioPrivacidad(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioPrivacidad {
  function fallo(operacion: string, error: { code?: string }): never {
    console.error("candidato_privacidad_fallo", { operacion, codigo: error.code });
    throw new Error(`Falló ${operacion}`);
  }
  async function llamar(funcion: string, datos?: Record<string, unknown>): Promise<unknown> {
    const { data, error } = await cliente.rpc(funcion, datos);
    if (error) fallo(funcion, error);
    return data;
  }
  return {
    ocultas: async () => esquemaEmpresa.array().parse(await llamar("mis_empresas_ocultas")),

    buscarEmpresas: async (texto) =>
      esquemaEmpresa
        .array()
        .parse(await llamar("buscar_empresas_para_ocultar", { p_texto: texto })),

    async ocultarA(empresaId) {
      const { error } = await cliente.rpc("ocultar_mi_cv_a", { p_organizacion_id: empresaId });
      if (!error) return "hecho";
      if (error.hint === "no_existe" || error.hint === "demasiadas") return error.hint;
      fallo("ocultar_mi_cv_a", error);
    },

    async mostrarA(empresaId) {
      await llamar("volver_a_mostrar_mi_cv_a", { p_organizacion_id: empresaId });
    },

    cuantasLoVieron: async () =>
      z
        .number()
        .int()
        .parse(await llamar("empresas_que_vieron_mi_cv")),

    pregunta: async () => esquemaPregunta.parse(await llamar("pregunta_de_busqueda")),

    async responderSiBusca(sigue) {
      await llamar("responder_si_busco", { p_sigo: sigue });
    },
  };
}
