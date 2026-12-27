import { clienteDeServicio } from "../../../nucleo/supabase/servicio";

/**
 * Cola de correos (`correo_outbox`). Usa la llave de servicio porque la vacía una tarea programada,
 * sin sesión de nadie, y porque la baja se hace desde el correo y los rebotes los avisa Resend, sin
 * entrar. Solo llama a seis funciones de la base; no lee ni escribe tablas.
 * REQUIERE APROBACIÓN DE C (AGENTS.md, regla 4).
 */
export type CorreoTomado = {
  id: string;
  tipo: string;
  correo: string | null;
  datos: unknown;
  /** Llave de baja; nula en los correos que no se pueden apagar. */
  baja: string | null;
};

export type RepositorioCorreos = {
  /** Aparta un lote para este Worker. */
  tomar(limite: number): Promise<CorreoTomado[]>;
  enviado(id: string, proveedorId: string): Promise<void>;
  fallido(id: string, error: string, definitivo: boolean): Promise<void>;
  /** Ya no se le escribe a esa dirección. */
  rebotado(proveedorId: string, correo: string, motivo: "rebote" | "queja"): Promise<void>;
  /** Encola los recordatorios de las entrevistas de las próximas 24 horas (NT-06). */
  recordarEntrevistas(): Promise<number>;
  /** Apaga la categoría de esa llave. Falso si la llave no existe. */
  darDeBaja(llave: string): Promise<boolean>;
};

export function crearRepositorioCorreos(env: object): RepositorioCorreos {
  const cliente = clienteDeServicio(env);
  async function llamar(funcion: string, argumentos: object): Promise<unknown> {
    const { data, error } = await cliente.rpc(funcion, argumentos);
    if (error) throw new Error(`Falló ${funcion}: ${error.code}`);
    return data;
  }
  return {
    tomar: async (limite) =>
      (await llamar("tomar_correos", { p_limite: limite })) as CorreoTomado[],
    enviado: async (id, proveedorId) => {
      await llamar("correo_enviado", { p_id: id, p_proveedor_id: proveedorId });
    },
    fallido: async (id, error, definitivo) => {
      await llamar("correo_fallido", { p_id: id, p_error: error, p_definitivo: definitivo });
    },
    rebotado: async (proveedorId, correo, motivo) => {
      await llamar("correo_rebotado", {
        p_proveedor_id: proveedorId,
        p_correo: correo,
        p_motivo: motivo,
      });
    },
    recordarEntrevistas: async () => (await llamar("recordar_entrevistas", {})) as number,
    darDeBaja: async (llave) => (await llamar("baja_de_avisos", { p_baja: llave })) !== null,
  };
}
