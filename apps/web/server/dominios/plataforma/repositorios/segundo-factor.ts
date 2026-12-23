import { isAuthSessionMissingError, type SupabaseClient } from "@supabase/supabase-js";
import { NoAutenticado, type Sesion } from "../../../nucleo";
import { clienteDeAuth, clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { ResultadoConTokens } from "./auth";

/** App autenticadora registrada en la cuenta. Sin verificar: se empezó y no se terminó. */
export type Factor = { id: string; verificado: boolean };

export type AltaDeFactor = {
  /** Imagen SVG del código QR, lista para `src`. */
  qr: string;
  /** La misma clave en texto, para quien no puede escanear. */
  clave: string;
};

export type RepositorioSegundoFactor = {
  /** El factor activo; si no hay, el que quedó a medias. */
  factor(): Promise<Factor | null>;
  /** Empieza de cero: borra los que quedaron a medias y crea uno nuevo. */
  inscribir(): Promise<AltaDeFactor>;
  comprobar(factorId: string, codigo: string): Promise<ResultadoConTokens<"codigo" | "limite">>;
  /** false si ya gastó sus intentos (la base lleva la cuenta). */
  apartarIntento(): Promise<boolean>;
  /** Deja la entrada en la bitácora. Lleva la sesión nueva, que ya trae el segundo factor. */
  anotar(sesionNueva: Sesion, activado: boolean): Promise<void>;
};

// Supabase exige pedir y responder el reto desde la misma IP, y el Worker puede salir por otra
// entre una llamada y la siguiente. Ese rechazo no revisa el código, así que se repite.
const VUELTAS_POR_CAMBIO_DE_IP = 3;

export function crearRepositorioSegundoFactor(
  sesion: Sesion,
  env: object,
): RepositorioSegundoFactor {
  async function conSesion() {
    const cliente: SupabaseClient = clienteDeAuth(env);
    const { data, error } = await cliente.auth.setSession({
      access_token: sesion.tokenAcceso,
      refresh_token: sesion.tokenRenovacion,
    });
    // La cookie sigue viva, pero la sesión se cerró en Supabase o la cuenta ya no existe.
    if (isAuthSessionMissingError(error) || error?.status === 401 || error?.status === 403) {
      throw new NoAutenticado();
    }
    if (error || !data.user) throw fallo("leer la cuenta", error);
    const factores = (data.user.factors ?? []).filter((f) => f.factor_type === "totp");
    return { cliente, factores };
  }

  return {
    async factor() {
      const { factores } = await conSesion();
      const elegido = factores.find((f) => f.status === "verified") ?? factores.at(-1);
      return elegido ? { id: elegido.id, verificado: elegido.status === "verified" } : null;
    },

    async inscribir() {
      const { cliente, factores } = await conSesion();
      for (const viejo of factores.filter((f) => f.status !== "verified")) {
        const { error } = await cliente.auth.mfa.unenroll({ factorId: viejo.id });
        if (error) throw fallo("quitar el intento anterior", error);
      }
      const { data, error } = await cliente.auth.mfa.enroll({
        factorType: "totp",
        issuer: "InariMex",
      });
      if (error) throw fallo("crear el segundo factor", error);
      return { qr: comoImagen(data.totp.qr_code), clave: data.totp.secret };
    },

    async comprobar(factorId, codigo) {
      const { cliente } = await conSesion();
      for (let vuelta = 1; ; vuelta++) {
        const { data, error } = await cliente.auth.mfa.challengeAndVerify({
          factorId,
          code: codigo,
        });
        if (!error) return { ok: true, tokens: data };
        if (error.code === "mfa_ip_address_mismatch" && vuelta < VUELTAS_POR_CAMBIO_DE_IP) continue;
        if (error.code === "mfa_verification_failed") return { ok: false, motivo: "codigo" };
        if (error.status === 429) return { ok: false, motivo: "limite" };
        throw fallo("revisar el código", error);
      }
    },

    async apartarIntento() {
      const { data, error } = await clienteDeUsuario(sesion, env).rpc(
        "apartar_intento_segundo_factor",
      );
      if (error) throw fallo("contar el intento", error);
      return data === true;
    },

    async anotar(sesionNueva, activado) {
      const { error } = await clienteDeUsuario(sesionNueva, env).rpc("anotar_segundo_factor", {
        p_activado: activado,
      });
      if (error) throw fallo("anotar la entrada", error);
    },
  };
}

/** Solo el código de error: nunca la clave ni los tokens. */
function fallo(accion: string, error: { code?: string | undefined } | null): Error {
  return new Error(`Segundo factor: no se pudo ${accion} (${error?.code ?? "sin código"})`);
}

/** Supabase manda el SVG sin codificar; así un "#" no corta la imagen. */
function comoImagen(qr: string): string {
  return `data:image/svg+xml;utf-8,${encodeURIComponent(qr.replace(/^data:image\/svg\+xml;utf-8,/, ""))}`;
}
