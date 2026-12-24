// Busca llaves y contraseñas en los archivos del repo y en todo su historial (RNF-37).
//
//   pnpm secretos          Lo de tu rama
//   pnpm secretos --all    Todas las ramas que tengas bajadas
//
// El repo es público: borrar una llave en otro commit no la quita, porque queda en el historial.
// Si encuentra una de verdad, se cambia primero (docs/operacion.md) y después se limpia.
// Nunca escribe el valor completo: los registros del CI también son públicos.

import { execFileSync, spawn } from "node:child_process";
import { createInterface } from "node:readline";

/** Un JWT solo es secreto si da permisos de servicio. El de Supabase local es igual para todo el mundo. */
const esLlaveDeServicio = (jwt) => {
  try {
    const datos = JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString());
    return datos.role === "service_role" && datos.iss !== "supabase-demo";
  } catch {
    return false;
  }
};
const esLocal = (url) => /@(localhost|127\.0\.0\.1|\[::1\]|db|postgres)[:/]/.test(url);
/** Una llave real mezcla mayúsculas, minúsculas y números. Las de prueba de Turnstile son públicas. */
const pareceReal = (texto) => {
  const valor = texto.replace(/^\w+["']?\s*[=:]\s*/, "");
  return [/[A-Z]/, /[a-z]/, /\d/].every((r) => r.test(valor)) && !/[123]x0{20}/.test(valor);
};

// `ejemplo` se arma en pedazos para que este archivo no se detecte a sí mismo.
const relleno = "aB3dE5fG7hJ9kL1mN2pQ4rS6tU8vW0xY";
const jwt = (datos) =>
  ["eyJhbGciOiJIUzI1NiJ9", Buffer.from(JSON.stringify(datos)).toString("base64url"), relleno].join(
    ".",
  );
const REGLAS = [
  {
    nombre: "Llave secreta de Supabase",
    patron: /\bsb_secret_[\w-]{20,}/g,
    ejemplo: `sb_secret_${relleno}`,
  },
  {
    nombre: "Llave de servicio de Supabase (JWT)",
    patron: /\beyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{20,}/g,
    cuenta: esLlaveDeServicio,
    ejemplo: jwt({ role: "service_role", iss: "supabase", ref: "x" }),
  },
  {
    nombre: "Acceso personal de Supabase",
    patron: /\bsbp_[a-f0-9]{40}\b/g,
    ejemplo: `sbp_${"a1".repeat(20)}`,
  },
  {
    nombre: "Llave de Resend",
    patron: /\bre_[A-Za-z0-9]{6,}_[A-Za-z0-9]{16,}/g,
    ejemplo: `re_AbCd1234_${relleno}`,
  },
  {
    nombre: "Acceso de GitHub",
    patron: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_\w{40,})/g,
    ejemplo: `ghp_${relleno}abcd`,
  },
  {
    nombre: "Llave de Amazon",
    patron: /\bAKIA[0-9A-Z]{16}\b/g,
    ejemplo: `AKIA${"A1B2".repeat(4)}`,
  },
  { nombre: "Llave de Google", patron: /\bAIza[\w-]{35}/g, ejemplo: `AIza${relleno}abc` },
  {
    nombre: "Llave de pagos",
    patron: /\b(?:(?:sk|rk)_live_[A-Za-z0-9]{16,}|whsec_[A-Za-z0-9+/]{24,}|APP_USR-[\w-]{30,})/g,
    ejemplo: `sk_live_${relleno}`,
  },
  {
    nombre: "Llave de Anthropic u OpenAI",
    patron: /\bsk-(?:ant|proj)-[\w-]{20,}/g,
    ejemplo: `sk-ant-${relleno}`,
  },
  {
    nombre: "Llave privada",
    patron: /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/g,
    ejemplo: ["-----BEGIN", "PRIVATE KEY-----"].join(" "),
  },
  {
    nombre: "Contraseña de base de datos",
    patron: /\bpostgres(?:ql)?:\/\/[^\s:@/"'`]+:[^\s@"'`$<{[]+@[^\s"'`]+/g,
    cuenta: (url) => !esLocal(url),
    ejemplo: ["postgresql://postgres", `${relleno}@db.ejemplo.supabase.co:5432/postgres`].join(":"),
  },
  {
    nombre: "Secreto de la app con valor",
    patron:
      /\b(?:SUPABASE_LLAVE_SERVICIO|SESION_SECRETO|TURNSTILE_SECRETO|RESEND_LLAVE|CLOUDFLARE_API_TOKEN)["']?\s*[=:]\s*["'`]?[\w+/=.-]{20,}/g,
    cuenta: pareceReal,
    ejemplo: ["SESION_SECRETO", relleno].join("="),
  },
];

/** Archivos que nunca se suben, digan lo que digan. */
const PROHIBIDO =
  /(^|\/)(\.env(\.(?!example$)[^/]+)?|\.dev\.vars(\.(?!example$)[^/]+)?|[^/]+\.(pem|p12|pfx|key))$/;

function buscar(texto) {
  return REGLAS.flatMap(({ nombre, patron, cuenta }) =>
    [...texto.matchAll(patron)]
      .filter(([valor]) => !cuenta || cuenta(valor))
      .map(([valor]) => ({ nombre, valor })),
  );
}

// Una regla rota no avisa: se queda callada. Por eso se prueban todas antes de empezar.
for (const { nombre, ejemplo } of REGLAS) {
  if (!buscar(`x = "${ejemplo}"`).some((h) => h.nombre === nombre)) {
    console.error(`La regla "${nombre}" ya no reconoce su ejemplo.`);
    process.exit(1);
  }
}
for (const permitido of [
  jwt({ role: "service_role", iss: "supabase-demo" }),
  jwt({ role: "anon", iss: "supabase" }),
  "postgresql://postgres:postgres@127.0.0.1:55322/postgres",
  "TURNSTILE_SECRETO=1x0000000000000000000000000000000AA",
  "SESION_SECRETO=",
  'SESION_SECRETO: "secreto-de-prueba-123456789"',
]) {
  if (buscar(permitido).length > 0) {
    console.error(`Una regla marca algo que sí se puede subir: ${permitido.slice(0, 24)}…`);
    process.exit(1);
  }
}

const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 28 });
if (git("rev-parse", "--is-shallow-repository").trim() === "true") {
  console.error("Falta el historial. En el CI, usa fetch-depth: 0 en actions/checkout.");
  process.exit(1);
}

const hallazgos = new Map();
const anotar = (donde, archivo, { nombre, valor }) => {
  const clave = `${nombre}|${archivo}|${valor}`;
  // Se queda el último: el historial va de lo nuevo a lo viejo, y lo que importa es cuándo entró.
  hallazgos.set(clave, `${nombre}: ${archivo} (${donde}) ${valor.slice(0, 6)}…`);
};

// `-m --first-parent` enseñaría dos veces cada fusión; con --cc basta lo que se escribió al resolverla.
const registro = spawn(
  "git",
  [
    "log",
    "-p",
    "--cc",
    "--no-color",
    "--no-ext-diff",
    "--format=commit %h",
    process.argv.includes("--all") ? "--all" : "HEAD",
  ],
  {
    stdio: ["ignore", "pipe", "inherit"],
  },
);
const termino = new Promise((listo) => registro.on("close", listo));
let commit = "";
let archivo = "";
let commits = 0;
for await (const renglon of createInterface({ input: registro.stdout })) {
  if (renglon.startsWith("commit ")) {
    commit = renglon.slice(7);
    commits += 1;
  } else if (renglon.startsWith("+++ ")) {
    archivo = renglon.slice(4).replace(/^b\//, "");
    if (PROHIBIDO.test(archivo))
      anotar(commit, archivo, { nombre: "Archivo de secretos", valor: "" });
  } else if (/^[ +]?\+/.test(renglon)) {
    for (const h of buscar(renglon)) anotar(commit, archivo, h);
  }
}
if ((await termino) !== 0 || commits === 0) {
  console.error("No se pudo leer el historial.");
  process.exit(1);
}

// Lo que está por subirse todavía no está en el historial.
for (const nombre of git("diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z").split(
  "\0",
)) {
  if (!nombre) continue;
  if (PROHIBIDO.test(nombre))
    anotar("sin commit", nombre, { nombre: "Archivo de secretos", valor: "" });
  for (const h of buscar(git("show", `:${nombre}`))) anotar("sin commit", nombre, h);
}

if (hallazgos.size > 0) {
  console.error(`${[...hallazgos.values()].join("\n")}\n`);
  console.error("Si es de verdad: cámbiala ya (docs/operacion.md) y avísale a Curiel.");
  process.exit(1);
}
console.log(`Sin secretos en ${commits} commits.`);
