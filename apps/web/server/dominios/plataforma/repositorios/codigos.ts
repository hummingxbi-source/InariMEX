import { clienteDeServicio } from "../../../nucleo/supabase/servicio";

/**
 * Lo que hay que saber de un correo antes de mandarle o aceptarle un código. Usa la llave de servicio
 * porque quien está entrando todavía no tiene sesión. Solo llama a dos funciones de la base.
 * REQUIERE APROBACIÓN DE C (AGENTS.md, regla 4).
 */
export type RepositorioCodigos = {
  /** Suma uno y dice si todavía se puede: 5 por hora y correo. */
  contar(correo: string, que: "envio" | "intento"): Promise<boolean>;
  /** Hay cuenta con ese correo, pero nunca lo confirmó. No se le dice a nadie. */
  faltaConfirmar(correo: string): Promise<boolean>;
};

export function crearRepositorioCodigos(env: object): RepositorioCodigos {
  const llamar = async (funcion: string, argumentos: object) => {
    const { data, error } = await clienteDeServicio(env).rpc(funcion, argumentos);
    if (error) throw new Error(`Falló ${funcion}: ${error.code}`);
    return data === true;
  };
  return {
    contar: (correo, que) => llamar("contar_codigo", { p_correo: correo, p_que: que }),
    faltaConfirmar: (correo) => llamar("falta_confirmar", { p_correo: correo }),
  };
}
