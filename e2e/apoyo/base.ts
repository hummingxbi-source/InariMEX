import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

// Cuentas desechables en la base LOCAL. Habla con Supabase Auth directo porque prepara y limpia
// datos de prueba; no es código de la app.

const variables = parseEnv(
  readFileSync(new URL("../../apps/web/.dev.vars", import.meta.url), "utf8"),
);

function variable(nombre: string): string {
  const valor = variables[nombre];
  if (!valor) throw new Error(`Falta ${nombre} en apps/web/.dev.vars`);
  return valor;
}

const url = new URL(variable("SUPABASE_URL"));
// Crea y borra cuentas: jamás contra staging o producción.
if (!["127.0.0.1", "localhost"].includes(url.hostname)) {
  throw new Error("Las pruebas de punta a punta solo corren contra Supabase local");
}

async function auth(metodo: string, ruta: string, cuerpo?: object): Promise<Response> {
  const llave = variable("SUPABASE_LLAVE_SERVICIO");
  const respuesta = await fetch(new URL(`/auth/v1/admin/${ruta}`, url), {
    method: metodo,
    headers: {
      apikey: llave,
      Authorization: `Bearer ${llave}`,
      "Content-Type": "application/json",
    },
    ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}),
  });
  if (!respuesta.ok) throw new Error(`Supabase Auth respondió ${respuesta.status} en ${metodo}`);
  return respuesta;
}

export type Cuenta = { correo: string; contrasena: string };

/** Datos de alguien que todavía no existe. */
export function personaNueva(): Cuenta {
  return {
    correo: `e2e-${randomUUID()}@prueba.test`,
    contrasena: randomBytes(18).toString("base64url"),
  };
}

/** Cuenta ya confirmada, para las pruebas que no son del registro. */
export async function crearCuenta(rol: "candidato" | "empresa" | "admin"): Promise<Cuenta> {
  const cuenta = personaNueva();
  await auth("POST", "users", {
    email: cuenta.correo,
    password: cuenta.contrasena,
    email_confirm: true,
    app_metadata: { rol },
  });
  return cuenta;
}

/** Borra solo la cuenta con ese correo exacto, y solo si la creó una de estas pruebas. */
export async function borrarCuenta({ correo }: Cuenta): Promise<void> {
  if (!/^e2e-[0-9a-f-]{36}@prueba\.test$/.test(correo)) {
    throw new Error("Esa cuenta no la creó una prueba de punta a punta");
  }
  const respuesta = await auth("GET", `users?per_page=1000&filter=${encodeURIComponent(correo)}`);
  const { users } = (await respuesta.json()) as { users: { id: string; email: string }[] };
  for (const { id } of users.filter((u) => u.email === correo)) await auth("DELETE", `users/${id}`);
}

/** Otro dispositivo con la cuenta abierta. Devuelve si todavía puede seguir dentro. */
export async function otroDispositivo(cuenta: Cuenta): Promise<() => Promise<boolean>> {
  const pedir = (tipo: string, cuerpo: object) =>
    fetch(new URL(`/auth/v1/token?grant_type=${tipo}`, url), {
      method: "POST",
      headers: { apikey: variable("SUPABASE_LLAVE_SERVICIO"), "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
    });
  const entrada = await pedir("password", { email: cuenta.correo, password: cuenta.contrasena });
  if (!entrada.ok) throw new Error(`No se pudo entrar: ${entrada.status}`);
  const { refresh_token } = (await entrada.json()) as { refresh_token: string };
  return async () => (await pedir("refresh_token", { refresh_token })).ok;
}

/** Datos que la app todavía no deja preparar desde la pantalla. Con la llave de servicio. */
export async function guardar(tabla: string, renglon: object): Promise<void> {
  await rest("POST", tabla, { apikey: variable("SUPABASE_LLAVE_SERVICIO") }, renglon);
}

/** Llena lo que falta del CV de una candidata de `preparar`, para las pantallas que lo piden completo. */
export async function completarCv(candidato: string): Promise<void> {
  const llaves = { apikey: variable("SUPABASE_LLAVE_SERVICIO") };
  const suyo = `eq.${encodeURIComponent(candidato)}`;
  await rest("PATCH", `perfiles?id=${suyo}`, llaves, { nombre: "Ana de Prueba" });
  await rest("PATCH", `candidatos?perfil_id=${suyo}`, llaves, {
    puesto_deseado: "Enfermera",
    disponibilidad: "inmediata",
    traslado_min: 30,
    sin_experiencia: true,
  });
  await guardar("candidato_contacto", { candidato_id: candidato, celular: "5512345678" });
  await guardar("formaciones", {
    candidato_id: candidato,
    grado: "licenciatura",
    escuela: "Escuela ficticia",
  });
}

/** Domicilio y RFC inventados, para llegar a "revisar y enviar" sin subir documentos. */
export async function completarExpediente(empresa: string): Promise<void> {
  const llaves = { apikey: variable("SUPABASE_LLAVE_SERVICIO") };
  await rest("PATCH", `sucursales?organizacion_id=eq.${encodeURIComponent(empresa)}`, llaves, {
    domicilio: "Calle Ficticia 1",
    cp: "50000",
    latitud: 19.29,
    longitud: -99.65,
  });
  await guardar("organizacion_rfc", {
    organizacion_id: empresa,
    rfc: "EEE010101AB1",
    razon_social: "Empresa Ficticia SA de CV",
    cp_fiscal: "50000",
    constancia_path: `${empresa}/prueba`,
  });
}

/** Adelanta el fin de la prueba gratis de la empresa que creó una prueba. */
export async function terminarPruebaEn(empresa: string, vence: Date): Promise<void> {
  const consulta = `organizacion_plan?organizacion_id=eq.${encodeURIComponent(empresa)}&estado=eq.prueba`;
  const llaves = { apikey: variable("SUPABASE_LLAVE_SERVICIO") };
  await rest("PATCH", consulta, llaves, { vence_en: vence.toISOString() });
}

/** Cuántas vacantes de ese sector ve quien no tiene cuenta, según la base. */
export async function vacantesSinCuenta(sector: string): Promise<number> {
  const llaves = { apikey: variable("SUPABASE_LLAVE_SERVICIO") };
  const conteo = (await rest("POST", "rpc/conteo_para_visitantes", llaves, {})) as {
    sector: string;
    total: number;
  }[];
  return conteo.filter((c) => c.sector === sector).reduce((suma, c) => suma + c.total, 0);
}

/** Borra los videos que creó una prueba. Los archivos se quedan en `.wrangler`. */
export async function borrarVideos(uids: string[]): Promise<void> {
  const llaves = { apikey: variable("SUPABASE_LLAVE_SERVICIO") };
  await rest("POST", "rpc/videos_borrados", llaves, { p_uids: uids });
}

/** Borra la empresa que creó una prueba, con sus vacantes y postulaciones. */
export async function borrarEmpresa(id: string): Promise<void> {
  const consulta = `organizaciones?id=eq.${encodeURIComponent(id)}&nombre_comercial=like.E2E%20*`;
  await rest("DELETE", consulta, { apikey: variable("SUPABASE_LLAVE_SERVICIO") });
}

/** Borra las fotos del reporte que creó una prueba. */
export async function borrarEvidencias(reporte: string): Promise<void> {
  const llave = variable("SUPABASE_LLAVE_SERVICIO");
  const pedir = async (metodo: string, ruta: string, cuerpo: object) => {
    const respuesta = await fetch(new URL(`/storage/v1/object/${ruta}`, url), {
      method: metodo,
      headers: {
        apikey: llave,
        Authorization: `Bearer ${llave}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(cuerpo),
    });
    if (!respuesta.ok) throw new Error(`Storage respondió ${respuesta.status} en ${metodo}`);
    return respuesta.json();
  };
  const lista = (await pedir("POST", "list/evidencias", { prefix: reporte })) as { name: string }[];
  await pedir("DELETE", "evidencias", { prefixes: lista.map((a) => `${reporte}/${a.name}`) });
}

/** `apikey` es la que decide el permiso, salvo que venga la sesión de una persona. */
async function rest(
  metodo: string,
  ruta: string,
  { apikey, sesion = apikey }: { apikey: string; sesion?: string },
  cuerpo?: object,
) {
  const respuesta = await fetch(new URL(`/rest/v1/${ruta}`, url), {
    method: metodo,
    headers: {
      apikey,
      Authorization: `Bearer ${sesion}`,
      "Content-Type": "application/json",
    },
    ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}),
  });
  const texto = await respuesta.text();
  if (!respuesta.ok) throw new Error(`${metodo} ${ruta.split("?")[0]}: ${texto}`);
  return texto ? (JSON.parse(texto) as unknown) : null;
}

/** Llama a una función de la base como esa persona, para los pasos que no son los de la prueba. */
export async function comoPersona(cuenta: Cuenta) {
  const entrada = await fetch(new URL("/auth/v1/token?grant_type=password", url), {
    method: "POST",
    headers: { apikey: variable("SUPABASE_LLAVE_PUBLICA"), "Content-Type": "application/json" },
    body: JSON.stringify({ email: cuenta.correo, password: cuenta.contrasena }),
  });
  if (!entrada.ok) throw new Error(`No se pudo entrar: ${entrada.status}`);
  const datos = (await entrada.json()) as { access_token: string; user: { id: string } };
  const llaves = { apikey: variable("SUPABASE_LLAVE_PUBLICA"), sesion: datos.access_token };
  return {
    id: datos.user.id,
    llamar: (rpc: string, args: object) => rest("POST", `rpc/${rpc}`, llaves, args),
    guardar: (tabla: string, renglon: object) => rest("POST", tabla, llaves, renglon),
    leer: (consulta: string) => rest("GET", consulta, llaves),
  };
}
