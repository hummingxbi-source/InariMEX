// Mucha gente navegando y postulándose a la vez (RNF-21).
//
//   pnpm ensayo:carga                                   100 personas y 20 postulaciones por minuto, en local
//   pnpm ensayo:carga --url https://… --personas 2000 --postulaciones 200 --minutos 5
//
// Solo local o staging: se lo pregunta a la app (/api/salud) antes de crear nada. Usa SUPABASE_URL,
// SUPABASE_LLAVE_PUBLICA, SUPABASE_LLAVE_SERVICIO y SESION_SECRETO del ambiente que se mide; en local
// las toma de apps/web/.dev.vars. Pasos y cuidados: docs/operacion.md, sección 9.
//
// Crea una empresa y cuentas inventadas, y las borra al terminar. Si se corta, el siguiente ensayo
// empieza borrando lo que quedó.
import { createCipheriv, randomBytes, randomInt, randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { setTimeout as esperar } from "node:timers/promises";
import { parseArgs, parseEnv } from "node:util";

const TOPE = { leer: 300, postular: 600 };
/** La app deja 10 por minuto a cada persona (D-090). */
const POR_CUENTA = 8;
/** Varias: el tope por persona es de 600 lecturas por minuto (D-170). Con los candidatos, menos de
 * las 30 que Supabase deja entrar cada 5 minutos desde una conexión. */
const DUENAS = 4;
/** Una de cada diez pantallas es de una empresa. */
const PARTE_EMPRESA = 0.1;
/** Lo que alguien se queda leyendo una pantalla. */
const PAUSA_MS = [10_000, 30_000];
const EMPRESA = "E2E Ensayo de carga";
const ES_DEL_ENSAYO = /^(delivered\+)?carga-[0-9a-f-]{36}@(prueba\.test|resend\.dev)$/;

function salir(mensaje) {
  console.error(mensaje);
  process.exit(1);
}

const { values: opciones } = parseArgs({
  options: {
    url: { type: "string", default: "http://localhost:5173" },
    personas: { type: "string", default: "100" },
    postulaciones: { type: "string", default: "20" },
    minutos: { type: "string", default: "1" },
  },
});
function numero(nombre, maximo) {
  const n = Number(opciones[nombre]);
  if (!Number.isInteger(n) || n < 1 || n > maximo) {
    salir(`--${nombre} va de 1 a ${maximo}.`);
  }
  return n;
}
const personas = numero("personas", 5000);
const porMinuto = numero("postulaciones", 200);
const minutos = numero("minutos", 10);
const APP = new URL(opciones.url).origin;
const enLocal = ["localhost", "127.0.0.1"].includes(new URL(APP).hostname);

const archivo = new URL("../apps/web/.dev.vars", import.meta.url);
const locales = enLocal && existsSync(archivo) ? parseEnv(readFileSync(archivo, "utf8")) : {};
function variable(nombre) {
  // En local mandan las de .dev.vars: así unas de staging olvidadas en la terminal no se usan aquí.
  const valor = locales[nombre] ?? process.env[nombre];
  if (!valor) salir(`Falta ${nombre}.`);
  return valor;
}
const SUPABASE = variable("SUPABASE_URL");
const PUBLICA = variable("SUPABASE_LLAVE_PUBLICA");
const SERVICIO = variable("SUPABASE_LLAVE_SERVICIO");
const SECRETO = Buffer.from(variable("SESION_SECRETO"), "base64");

const salud = await fetch(`${APP}/api/salud`)
  .then((r) => r.json())
  .catch(() => salir(`La app no contesta en ${APP}.`));
if (salud.ambiente !== (enLocal ? "local" : "staging")) {
  salir(`Esa app dice que es "${salud.ambiente}". El ensayo solo corre en local o en staging.`);
}

async function supabase(metodo, ruta, cuerpo, llave = SERVICIO) {
  const r = await fetch(new URL(ruta, SUPABASE), {
    method: metodo,
    headers: {
      apikey: llave,
      Authorization: `Bearer ${llave}`,
      "Content-Type": "application/json",
    },
    ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}),
  });
  const texto = await r.text();
  if (!r.ok) throw new Error(`Supabase respondió ${r.status} en ${ruta.split("?")[0]}: ${texto}`);
  return texto ? JSON.parse(texto) : null;
}
const guardar = (tabla, renglones) => supabase("POST", `/rest/v1/${tabla}`, renglones);

/** La cookie como la arma la app (server/nucleo/sesion): entrar por la pantalla pide Turnstile. */
function cookieDe(tokens, rol, usuarioId) {
  const sesion = {
    v: 1,
    usuarioId,
    rol,
    aal: "aal1",
    tokenAcceso: tokens.access_token,
    tokenRenovacion: tokens.refresh_token,
    expiraEn: tokens.expires_at,
    creadaEn: Math.floor(Date.now() / 1000),
    recordar: false,
  };
  const iv = randomBytes(12);
  const cifrador = createCipheriv("aes-256-gcm", SECRETO, iv).setAAD(Buffer.from("__Host-sesion"));
  const cifrado = Buffer.concat([
    cifrador.update(JSON.stringify(sesion)),
    cifrador.final(),
    cifrador.getAuthTag(),
  ]);
  return `__Host-sesion=v1.${iv.toString("base64url")}.${cifrado.toString("base64url")}`;
}

async function crearCuenta(rol) {
  // En staging sí salen correos: esta dirección de Resend los recibe sin que cuenten como rebote.
  const quien = `carga-${randomUUID()}`;
  const correo = enLocal ? `${quien}@prueba.test` : `delivered+${quien}@resend.dev`;
  const password = randomBytes(18).toString("base64url");
  const { id } = await supabase("POST", "/auth/v1/admin/users", {
    email: correo,
    password,
    email_confirm: true,
    app_metadata: { rol },
  });
  const entrada = { email: correo, password };
  const tokens = await supabase("POST", "/auth/v1/token?grant_type=password", entrada, PUBLICA);
  return { id, cookie: cookieDe(tokens, rol, id) };
}

async function crearCandidato() {
  const cuenta = await crearCuenta("candidato");
  const suyo = { candidato_id: cuenta.id };
  await supabase("PATCH", `/rest/v1/perfiles?id=eq.${cuenta.id}`, { nombre: "Persona de Ensayo" });
  await guardar("candidatos", {
    perfil_id: cuenta.id,
    municipio: "Toluca",
    sector: "salud",
    puesto_deseado: "Enfermera",
    sueldo_min: 9000,
    turnos: ["matutino"],
    disponibilidad: "inmediata",
    traslado_min: 30,
    sin_experiencia: true,
  });
  await guardar("candidato_contacto", { ...suyo, celular: "5512345678" });
  await guardar("formaciones", { ...suyo, grado: "licenciatura", escuela: "Escuela ficticia" });
  return cuenta;
}

async function limpiar() {
  // Primero la empresa: se lleva sus vacantes y postulaciones.
  await supabase(
    "DELETE",
    `/rest/v1/organizaciones?nombre_comercial=eq.${encodeURIComponent(EMPRESA)}`,
  );
  const { users } = await supabase("GET", "/auth/v1/admin/users?per_page=1000&filter=carga-");
  const mias = users.filter((u) => ES_DEL_ENSAYO.test(u.email ?? ""));
  for (const { id } of mias) await supabase("DELETE", `/auth/v1/admin/users/${id}`);
  return mias.length;
}

const medidas = new Map();
/** Pide una pantalla. Lo que no contesta lo esperado cuenta como error, con su motivo. */
async function pedir(tipo, nombre, ruta, { cookie, espera = 200, ...resto } = {}) {
  const inicio = performance.now();
  let falla = null;
  try {
    const r = await fetch(APP + ruta, {
      redirect: "manual",
      ...resto,
      headers: {
        ...(cookie ? { Cookie: cookie } : {}),
        // En local, cada petición llega de otra dirección, como en la vida real.
        ...(enLocal ? { "CF-Connecting-IP": `198.18.${randomInt(256)}.${randomInt(1, 255)}` } : {}),
        ...resto.headers,
      },
      signal: AbortSignal.timeout(30_000),
    });
    await r.arrayBuffer();
    const destino = r.headers.get("location") ?? "";
    if (r.status !== espera || (tipo === "postular" && !destino.includes("/postulaciones/"))) {
      falla = `${r.status} ${destino}`.trim();
    }
  } catch (error) {
    falla = error.name === "TimeoutError" ? "más de 30 s" : (error.cause?.code ?? error.message);
  }
  const m = medidas.get(nombre) ?? { tipo, ms: [], fallas: new Map() };
  medidas.set(nombre, m);
  if (falla) m.fallas.set(falla, (m.fallas.get(falla) ?? 0) + 1);
  else m.ms.push(performance.now() - inicio);
  return falla;
}

const alAzar = (lista) => lista[randomInt(lista.length)];
const percentil = (ms, p) =>
  Math.round([...ms].sort((a, b) => a - b)[Math.ceil(ms.length * p) - 1] ?? 0);

let cortado = false;
process.once("SIGINT", () => {
  console.log("\nTermino y borro lo que creé…");
  cortado = true;
});

async function ensayar() {
  const cuantas = Math.ceil(porMinuto / POR_CUENTA);
  const vacantes = Array.from({ length: POR_CUENTA * minutos }, () => randomUUID());
  // Una primero: si las llaves no son las de esa app, se detiene con una sola cuenta creada.
  const candidatos = [await crearCandidato()];
  const primera = { cookie: candidatos[0].cookie };
  const falla = await pedir("leer", "prueba", "/candidato", primera);
  medidas.clear();
  if (falla) throw new Error(`La app no aceptó la sesión (${falla}). ¿Las llaves son las suyas?`);
  while (candidatos.length < cuantas) candidatos.push(await crearCandidato());

  const duenas = [];
  while (duenas.length < DUENAS) duenas.push(await crearCuenta("empresa"));
  const empresa = randomUUID();
  await guardar("organizaciones", {
    id: empresa,
    nombre_comercial: EMPRESA,
    tipo: "pyme",
    sector: "salud",
    municipio: "Toluca",
    estado_verificacion: "verificada",
  });
  await guardar(
    "miembros",
    duenas.map(({ id }) => ({ organizacion_id: empresa, perfil_id: id, rol: "dueno" })),
  );
  await guardar(
    "vacantes",
    vacantes.map((id, i) => ({
      id,
      organizacion_id: empresa,
      titulo: `Enfermería de ensayo ${i + 1}`,
      sector: "salud",
      descripcion: "Vacante de un ensayo automático. Se borra sola al terminar.",
      sueldo_min: 12000,
      sueldo_max: 14000,
      turno: "matutino",
      contrato: "planta",
      prestaciones: ["de_ley"],
      municipio: "Toluca",
      estado: "publicada",
    })),
  );

  // Las públicas limitan por conexión: en staging todo sale de una sola y se bloquearía (D-168).
  const pantallas = [
    ...(enLocal
      ? [
          { nombre: "Bienvenida", ruta: () => "/" },
          { nombre: "Empleos", ruta: () => "/empleos" },
        ]
      : []),
    { nombre: "Inicio del candidato", quien: "candidato", ruta: () => "/candidato" },
    { nombre: "Vacantes", quien: "candidato", ruta: () => "/candidato/vacantes" },
    {
      nombre: "Una vacante",
      quien: "candidato",
      ruta: () => `/candidato/vacantes/${alAzar(vacantes)}`,
    },
    {
      nombre: "Mis postulaciones",
      quien: "candidato",
      ruta: () => "/candidato/postulaciones",
    },
    { nombre: "Inicio de la empresa", quien: "empresa", ruta: () => "/empresa" },
    {
      nombre: "Postulantes",
      quien: "empresa",
      ruta: () => `/empresa/vacantes/${alAzar(vacantes)}/postulantes`,
    },
  ];
  const cookieDeQuien = (quien) =>
    quien ? alAzar(quien === "empresa" ? duenas : candidatos).cookie : undefined;

  const inicio = Date.now();
  const fin = inicio + minutos * 60_000;
  const sigue = () => !cortado && Date.now() < fin;
  const dormir = async (ms) => {
    const hasta = Math.min(fin, Date.now() + ms);
    while (!cortado && Date.now() < hasta) await esperar(Math.min(500, hasta - Date.now()));
  };

  const navegar = async () => {
    // Llegan repartidas, no todas en el mismo segundo.
    await dormir(randomInt(PAUSA_MS[1]));
    while (sigue()) {
      const deEmpresa = Math.random() < PARTE_EMPRESA;
      const p = alAzar(pantallas.filter((x) => (x.quien === "empresa") === deEmpresa));
      await pedir("leer", p.nombre, p.ruta(), { cookie: cookieDeQuien(p.quien) });
      await dormir(randomInt(...PAUSA_MS));
    }
  };

  // Cada pareja de persona y vacante sale una vez: nadie se postula dos veces a la misma.
  const total = porMinuto * minutos;
  const postular = async (n) => {
    await dormir((n * 60_000) / porMinuto);
    if (!sigue()) return;
    const { cookie } = candidatos[n % candidatos.length];
    const vacante = vacantes[Math.floor(n / candidatos.length)];
    await pedir("postular", "Postularse", `/candidato/vacantes/${vacante}`, {
      method: "POST",
      body: new URLSearchParams(),
      headers: { Origin: APP },
      cookie,
      espera: 302,
    });
  };

  console.log(
    `${personas} personas navegando y ${porMinuto} postulaciones por minuto, ${minutos} min en ${APP}…`,
  );
  await Promise.all([
    ...Array.from({ length: personas }, navegar),
    ...Array.from({ length: total }, (_, n) => postular(n)),
  ]);

  const guardadas = await supabase(
    "GET",
    `/rest/v1/postulaciones?select=count&organizacion_id=eq.${empresa}`,
  );
  return { segundos: (Date.now() - inicio) / 1000, guardadas: guardadas[0].count, total };
}

function informar({ segundos, guardadas, total }) {
  let bien = !cortado;
  let peticiones = 0;
  console.log("\n   p50     p95   veces  errores");
  for (const [nombre, { tipo, ms, fallas }] of medidas) {
    const errores = [...fallas.values()].reduce((a, b) => a + b, 0);
    const p95 = percentil(ms, 0.95);
    const pasa = errores === 0 && p95 <= TOPE[tipo];
    bien &&= pasa;
    peticiones += ms.length + errores;
    const cifras = [percentil(ms, 0.5), p95, ms.length + errores, errores];
    console.log(
      `${cifras.map((c) => String(c).padStart(6)).join("  ")}  ${pasa ? "  " : "NO"} ${nombre}` +
        [...fallas].map(([f, n]) => ` · ${n} × ${f}`).join(""),
    );
  }
  console.log(
    `\n${(peticiones / segundos).toFixed(1)} peticiones por segundo. Guardadas ${guardadas} de ${total} postulaciones.`,
  );
  if (guardadas !== total) bien = false;
  console.log(
    bien
      ? "Cumple: sin errores, 300 ms al leer y 600 ms al postularse (p95)."
      : "No cumple. Tope: cero errores, 300 ms al leer y 600 ms al postularse (p95).",
  );
  if (!bien) process.exitCode = 1;
}

const viejas = await limpiar();
if (viejas) console.log(`Borré ${viejas} cuentas de un ensayo que se cortó.`);
try {
  informar(await ensayar());
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  console.log(`Borré las ${await limpiar()} cuentas de este ensayo y su empresa.`);
}
