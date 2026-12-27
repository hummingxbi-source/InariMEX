import { NoAutenticado, type Sesion } from "../../../nucleo";
import { clienteDeAuth, clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { SeccionDeDatos } from "../servicios/mis-datos";

/** `unico_dueno`: su empresa se quedaría sin nadie que la administre. */
export type SituacionDeCuenta = "si" | "unico_dueno";

/** Borrar la cuenta propia. Todo con el token de la persona; no usa la llave de servicio. */
export type RepositorioCuenta = {
  situacion(): Promise<SituacionDeCuenta>;
  /** El correo actual, para comprobar la contraseña. */
  correo(): Promise<string>;
  /** El correo nuevo que falta confirmar. Los códigos vencen en una hora; después ya no cuenta. */
  correoPorConfirmar(): Promise<string | null>;
  /** Por qué ya no se le escribe, o null si sus correos llegan bien. */
  correoNoLlega(): Promise<"rebote" | "queja" | null>;
  volverAEscribirme(): Promise<void>;
  /** Todo lo suyo, por secciones. Queda en la bitácora. */
  misDatos(): Promise<SeccionDeDatos[]>;
  /** La foto va aparte: la base no puede borrar archivos. */
  borrarFoto(): Promise<void>;
  borrar(): Promise<"borrada" | "unico_dueno">;
};

/** `otp_expiry` de Supabase Auth. */
const VIDA_DEL_CODIGO = 60 * 60 * 1000;

export function crearRepositorioCuenta(sesion: Sesion, env: object): RepositorioCuenta {
  const cliente = clienteDeUsuario(sesion, env);
  const usuario = async () => {
    const { data, error } = await clienteDeAuth(env).auth.getUser(sesion.tokenAcceso);
    if (error?.status === 401 || error?.status === 403) throw new NoAutenticado();
    if (error || !data.user.email) throw fallo("leer el correo", error?.code);
    return { ...data.user, email: data.user.email };
  };
  return {
    async situacion() {
      const { data, error } = await cliente.rpc("puedo_borrar_mi_cuenta");
      if (error) throw fallo("revisar la cuenta", error.code);
      return data as SituacionDeCuenta;
    },
    correo: async () => (await usuario()).email,
    async correoPorConfirmar() {
      const { new_email, email_change_sent_at } = await usuario();
      const vigente = Date.parse(email_change_sent_at ?? "") > Date.now() - VIDA_DEL_CODIGO;
      return new_email && vigente ? new_email : null;
    },
    async correoNoLlega() {
      const { data, error } = await cliente.rpc("mi_correo_no_llega");
      if (error) throw fallo("revisar los rebotes", error.code);
      return data as "rebote" | "queja" | null;
    },
    async volverAEscribirme() {
      const { error } = await cliente.rpc("volver_a_escribirme");
      if (error) throw fallo("volver a escribirle", error.code);
    },
    async misDatos() {
      const { data, error } = await cliente.rpc("mis_datos");
      if (error) throw fallo("preparar los datos", error.hint || error.code);
      return data as SeccionDeDatos[];
    },
    async borrarFoto() {
      const { error } = await cliente.storage
        .from("fotos-candidatos")
        .remove([`${sesion.usuarioId}/foto.webp`, `${sesion.usuarioId}/foto.jpg`]);
      if (error) throw fallo("borrar la foto", error.name);
    },
    async borrar() {
      const { error } = await cliente.rpc("borrar_mi_cuenta");
      if (!error) return "borrada";
      if (error.hint === "ultimo_dueno") return "unico_dueno";
      throw fallo("borrar la cuenta", error.hint || error.code);
    },
  };
}

/** Solo el código de error: nunca datos de la persona. */
function fallo(accion: string, codigo: string | undefined): Error {
  return new Error(`No se pudo ${accion} (${codigo ?? "sin código"})`);
}
