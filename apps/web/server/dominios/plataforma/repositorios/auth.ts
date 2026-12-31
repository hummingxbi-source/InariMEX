import { leerEntorno, type TokensDeSupabase } from "../../../nucleo";
import { estaFiltrada } from "../../../nucleo/contrasenas";
import { clienteDeAuth } from "../../../nucleo/supabase/usuario";

/**
 * Conversación con Supabase Auth para el acceso. Única capa que conoce Supabase en este flujo.
 * Devuelve motivos propios, nunca los errores crudos de Supabase.
 */
export type ResultadoConTokens<M extends string> =
  | { ok: true; tokens: TokensDeSupabase }
  | { ok: false; motivo: M };

export type RepositorioAuth = {
  entrarConContrasena(
    correo: string,
    contrasena: string,
  ): Promise<ResultadoConTokens<"credenciales" | "correo_sin_confirmar" | "limite" | "otro">>;
  pedirRecuperacion(correo: string, urlDeRegreso: string): Promise<void>;
  restablecerContrasena(
    tokenHash: string,
    contrasena: string,
  ): Promise<
    ResultadoConTokens<"enlace_invalido" | "contrasena_debil" | "misma_contrasena" | "otro">
  >;
  /** Comprueba la contraseña actual, la cambia y cierra las demás sesiones. Devuelve una sesión nueva. */
  cambiarContrasena(
    correo: string,
    actual: string,
    nueva: string,
  ): Promise<
    ResultadoConTokens<"credenciales" | "limite" | "contrasena_debil" | "misma_contrasena" | "otro">
  >;
  /** Comprueba la contraseña y manda un código al correo actual y otro al nuevo. */
  pedirCambioDeCorreo(
    correo: string,
    contrasena: string,
    nuevo: string,
  ): Promise<{ ok: true } | { ok: false; motivo: "credenciales" | "limite" | "ocupado" | "otro" }>;
  /** Con el primer código no hay tokens todavía; con el segundo el correo ya cambió. */
  confirmarCambioDeCorreo(
    buzon: string,
    codigo: string,
  ): Promise<ResultadoConTokens<"codigo_invalido"> | { ok: true; tokens: null }>;
  /**
   * Crea la cuenta con signUp. El rol pedido y los consentimientos viajan en user_metadata y la
   * base los pasa a app_metadata y a `consentimientos` (migración 20261208120000).
   * Si el correo ya existe, Supabase responde igual que con uno nuevo: no se revela nada.
   */
  registrarCuenta(
    cuenta: CuentaNueva,
  ): Promise<{ ok: true } | { ok: false; motivo: "contrasena_debil" | "limite" | "otro" }>;
  confirmarCorreo(tokenHash: string): Promise<ResultadoConTokens<"enlace_invalido">>;
  /** El código de 6 números del correo de confirmación o del de entrar: Supabase no los distingue. */
  confirmarConCodigo(
    correo: string,
    codigo: string,
  ): Promise<ResultadoConTokens<"enlace_invalido">>;
  /** Manda un código para entrar sin contraseña. No dice si la cuenta existe ni la crea. */
  pedirCodigo(correo: string): Promise<void>;
  /** Vuelve a mandar el correo de confirmación. No dice si la cuenta existe. */
  reenviarConfirmacion(
    correo: string,
    urlDeRegreso: string,
  ): Promise<{ ok: boolean; limite?: true }>;
  cerrarSesion(tokenAcceso: string): Promise<void>;
};

export type CuentaNueva = {
  correo: string;
  contrasena: string;
  rol: "candidato" | "empresa";
  nombre: string;
  /** Documento → versión aceptada (AAAA-MM-DD). */
  consentimientos: Record<"aviso_privacidad" | "terminos" | "mayoria_de_edad", string>;
  urlDeRegreso: string;
  /** Lo que buscó antes de registrarse; viaja en user_metadata (no es de confianza: solo sugiere). */
  busqueda?: { sector?: string; puesto?: string; municipio?: string };
};

export function crearRepositorioAuth(env: object): RepositorioAuth {
  return {
    async entrarConContrasena(correo, contrasena) {
      const { data, error } = await clienteDeAuth(env).auth.signInWithPassword({
        email: correo,
        password: contrasena,
      });
      if (!error && data.session) return { ok: true, tokens: data.session };
      if (error?.code === "email_not_confirmed")
        return { ok: false, motivo: "correo_sin_confirmar" };
      // Supabase dice que una cuenta está suspendida aunque la contraseña esté mal. Contestamos lo mismo
      // que con una contraseña equivocada, para no contarle a cualquiera: el motivo ya le llegó por correo.
      if (error?.code === "invalid_credentials" || error?.code === "user_banned") {
        return { ok: false, motivo: "credenciales" };
      }
      if (error?.status === 429) return { ok: false, motivo: "limite" };
      console.error("auth_entrar_fallo", { codigo: error?.code, estado: error?.status });
      return { ok: false, motivo: "otro" };
    },

    async pedirRecuperacion(correo, urlDeRegreso) {
      const { error } = await clienteDeAuth(env).auth.resetPasswordForEmail(correo, {
        redirectTo: urlDeRegreso,
      });
      // No se le dice a nadie si el correo existe; solo se registra el código para depurar.
      if (error) console.warn("auth_recuperar_fallo", { codigo: error.code, estado: error.status });
    },

    async restablecerContrasena(tokenHash, contrasena) {
      // Antes de usar el enlace, que sirve una sola vez.
      if (await estaFiltrada(contrasena)) return { ok: false, motivo: "contrasena_debil" };
      const cliente = clienteDeAuth(env);
      const verificado = await cliente.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" });
      if (verificado.error || !verificado.data.session) {
        return { ok: false, motivo: "enlace_invalido" };
      }

      const cambio = await cliente.auth.updateUser({ password: contrasena });
      if (cambio.error) {
        if (cambio.error.code === "weak_password") return { ok: false, motivo: "contrasena_debil" };
        if (cambio.error.code === "same_password") return { ok: false, motivo: "misma_contrasena" };
        console.error("auth_restablecer_fallo", { codigo: cambio.error.code });
        return { ok: false, motivo: "otro" };
      }

      // Si alguien más tenía la cuenta abierta, se le cierra la sesión.
      await cliente.auth.signOut({ scope: "others" });
      return { ok: true, tokens: verificado.data.session };
    },

    async cambiarContrasena(correo, actual, nueva) {
      if (await estaFiltrada(nueva)) return { ok: false, motivo: "contrasena_debil" };
      const cliente = clienteDeAuth(env);
      // Entrar otra vez comprueba la contraseña y da la sesión reciente que Supabase pide para cambiarla.
      const { data, error } = await cliente.auth.signInWithPassword({
        email: correo,
        password: actual,
      });
      if (error || !data.session) {
        if (error?.code === "invalid_credentials" || error?.code === "user_banned") {
          return { ok: false, motivo: "credenciales" };
        }
        if (error?.status === 429) return { ok: false, motivo: "limite" };
        console.error("auth_cambiar_fallo", { codigo: error?.code, estado: error?.status });
        return { ok: false, motivo: "otro" };
      }
      const cambio = await cliente.auth.updateUser({ password: nueva });
      if (cambio.error) {
        // La sesión que se acaba de abrir no la va a usar nadie.
        await cliente.auth.signOut({ scope: "local" });
        if (cambio.error.code === "weak_password") return { ok: false, motivo: "contrasena_debil" };
        if (cambio.error.code === "same_password") return { ok: false, motivo: "misma_contrasena" };
        console.error("auth_cambiar_fallo", { codigo: cambio.error.code });
        return { ok: false, motivo: "otro" };
      }
      // Si alguien más tenía la cuenta abierta, se le cierra la sesión.
      const cierre = await cliente.auth.signOut({ scope: "others" });
      if (cierre.error) console.error("auth_cerrar_demas_fallo", { codigo: cierre.error.code });
      return { ok: true, tokens: data.session };
    },

    async pedirCambioDeCorreo(correo, contrasena, nuevo) {
      const cliente = clienteDeAuth(env);
      const { data, error } = await cliente.auth.signInWithPassword({
        email: correo,
        password: contrasena,
      });
      if (error || !data.session) {
        if (error?.code === "invalid_credentials" || error?.code === "user_banned") {
          return { ok: false, motivo: "credenciales" };
        }
        if (error?.status === 429) return { ok: false, motivo: "limite" };
        console.error("auth_correo_fallo", { codigo: error?.code, estado: error?.status });
        return { ok: false, motivo: "otro" };
      }
      const cambio = await cliente.auth.updateUser({ email: nuevo });
      // Esa sesión solo servía para pedir el cambio.
      await cliente.auth.signOut({ scope: "local" });
      if (!cambio.error) return { ok: true };
      if (cambio.error.code === "email_exists") return { ok: false, motivo: "ocupado" };
      if (cambio.error.status === 429) return { ok: false, motivo: "limite" };
      console.error("auth_correo_fallo", { codigo: cambio.error.code });
      return { ok: false, motivo: "otro" };
    },

    async confirmarCambioDeCorreo(buzon, codigo) {
      const { data, error } = await clienteDeAuth(env).auth.verifyOtp({
        email: buzon,
        token: codigo,
        type: "email_change",
      });
      if (error) return { ok: false, motivo: "codigo_invalido" };
      return { ok: true, tokens: data.session };
    },

    async registrarCuenta(cuenta) {
      if (await estaFiltrada(cuenta.contrasena)) return { ok: false, motivo: "contrasena_debil" };
      const { error } = await clienteDeAuth(env).auth.signUp({
        email: cuenta.correo,
        password: cuenta.contrasena,
        options: {
          emailRedirectTo: cuenta.urlDeRegreso,
          data: {
            rol_solicitado: cuenta.rol,
            nombre: cuenta.nombre,
            consentimientos: cuenta.consentimientos,
            ...(cuenta.busqueda ? { busqueda: cuenta.busqueda } : {}),
          },
        },
      });
      if (!error || error.code === "user_already_exists") return { ok: true };
      if (error.code === "weak_password") return { ok: false, motivo: "contrasena_debil" };
      if (error.status === 429) return { ok: false, motivo: "limite" };
      console.error("auth_registro_fallo", { codigo: error.code, estado: error.status });
      return { ok: false, motivo: "otro" };
    },

    async confirmarCorreo(tokenHash) {
      const { data, error } = await clienteDeAuth(env).auth.verifyOtp({
        token_hash: tokenHash,
        type: "email",
      });
      if (error || !data.session) return { ok: false, motivo: "enlace_invalido" };
      return { ok: true, tokens: data.session };
    },

    async confirmarConCodigo(correo, codigo) {
      const { data, error } = await clienteDeAuth(env).auth.verifyOtp({
        email: correo,
        token: codigo,
        type: "email",
      });
      if (error || !data.session) return { ok: false, motivo: "enlace_invalido" };
      return { ok: true, tokens: data.session };
    },

    async pedirCodigo(correo) {
      const { error } = await clienteDeAuth(env).auth.signInWithOtp({
        email: correo,
        options: { shouldCreateUser: false },
      });
      // `otp_disabled` es que no hay cuenta con ese correo: es normal y no se anota.
      if (error && error.code !== "otp_disabled") {
        console.warn("auth_codigo_fallo", { codigo: error.code, estado: error.status });
      }
    },

    async reenviarConfirmacion(correo, urlDeRegreso) {
      const { error } = await clienteDeAuth(env).auth.resend({
        type: "signup",
        email: correo,
        options: { emailRedirectTo: urlDeRegreso },
      });
      if (!error) return { ok: true };
      if (error.status === 429) return { ok: false, limite: true };
      console.warn("auth_reenviar_fallo", { codigo: error.code, estado: error.status });
      return { ok: false };
    },

    async cerrarSesion(tokenAcceso) {
      const { SUPABASE_URL, SUPABASE_LLAVE_PUBLICA } = leerEntorno(env);
      try {
        await fetch(`${SUPABASE_URL}/auth/v1/logout?scope=local`, {
          method: "POST",
          headers: { apikey: SUPABASE_LLAVE_PUBLICA, Authorization: `Bearer ${tokenAcceso}` },
        });
      } catch {
        // La cookie se borra de todos modos; el token vence solo.
      }
    },
  };
}
