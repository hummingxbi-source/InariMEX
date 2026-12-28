import type { DatosSegundoFactor } from "@inarimex/esquemas";
import {
  DemasiadasPeticiones,
  EntradaInvalida,
  type Sesion,
  sesionDesdeTokens,
} from "../../../nucleo";
import type { AltaDeFactor, RepositorioSegundoFactor } from "../repositorios/segundo-factor";

/**
 * Segundo factor de los administradores (RF-05): activar la app autenticadora la primera vez y
 * pedir su código en cada inicio de sesión. Devuelve una sesión nueva, ya con el segundo factor.
 */
export type DependenciasSegundoFactor = {
  repo: RepositorioSegundoFactor;
  limitar: (clave: string) => Promise<void>;
  /** Solo cuenta: no lleva quién fue. */
  contarFallido: () => Promise<void>;
};

export const MENSAJES_SEGUNDO_FACTOR = {
  codigo: "Ese código no coincide o ya cambió. Escribe el que ves ahora en tu app.",
  bloqueado: "Ya van varios intentos. Espera 15 minutos y vuelve a probar.",
  sinEmpezar: "Vuelve a empezar para ver un código QR nuevo.",
  yaActivo: "Tu app autenticadora ya está activa. Escribe su código para entrar.",
} as const;

export function crearServicioSegundoFactor({
  repo,
  limitar,
  contarFallido,
}: DependenciasSegundoFactor) {
  return {
    /** "activar" la primera vez; "comprobar" si ya tiene su app autenticadora. */
    async paso(): Promise<"activar" | "comprobar"> {
      return (await repo.factor())?.verificado ? "comprobar" : "activar";
    },

    async empezar(sesion: Sesion): Promise<AltaDeFactor> {
      await limitar(sesion.usuarioId);
      // Con uno activo no se agrega otro desde aquí: bastaría la contraseña para saltárselo.
      if ((await repo.factor())?.verificado) {
        throw new EntradaInvalida({ formulario: MENSAJES_SEGUNDO_FACTOR.yaActivo });
      }
      return repo.inscribir();
    },

    async comprobar(sesion: Sesion, datos: DatosSegundoFactor): Promise<Sesion> {
      await limitar(sesion.usuarioId);
      const factor = await repo.factor();
      if (!factor) throw new EntradaInvalida({ formulario: MENSAJES_SEGUNDO_FACTOR.sinEmpezar });
      if (!(await repo.apartarIntento())) {
        await contarFallido();
        throw new EntradaInvalida({ formulario: MENSAJES_SEGUNDO_FACTOR.bloqueado });
      }

      const resultado = await repo.comprobar(factor.id, datos.codigo);
      if (!resultado.ok) {
        if (resultado.motivo === "limite") throw new DemasiadasPeticiones(60);
        await contarFallido();
        throw new EntradaInvalida({ codigo: MENSAJES_SEGUNDO_FACTOR.codigo });
      }

      // La sesión de administrador no se recuerda: termina al cerrar el navegador.
      const nueva = sesionDesdeTokens(resultado.tokens, {
        recordar: false,
        creadaEn: sesion.creadaEn,
      });
      if (nueva?.aal !== "aal2" || nueva.rol !== "admin" || nueva.usuarioId !== sesion.usuarioId) {
        throw new Error("Supabase no devolvió una sesión de administrador con segundo factor");
      }
      // Sin registro en la bitácora no hay entrada: si esto falla, la sesión no se entrega.
      await repo.anotar(nueva, !factor.verificado);
      return nueva;
    },
  };
}
