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
