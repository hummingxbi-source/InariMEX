// ¿Quedó bien lo que se publicó? Córrelo después de cada publicación.
//
//   pnpm comprobar:ambiente https://app.inarimex.com             espera producción
//   pnpm comprobar:ambiente https://… --ambiente staging
//   pnpm comprobar:ambiente http://localhost:5173 --ambiente local
//
// Solo pide páginas, sin entrar ni mandar nada, y no usa llaves: también sirve en producción.
// Lo que no alcanza a ver, y va a mano: docs/operacion.md, sección 11 ("No alcanza a ver").
import { connect } from "node:tls";
import { parseArgs } from "node:util";

const AMBIENTES = ["local", "staging", "produccion"];
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { ambiente: { type: "string", default: "produccion" } },
});
const { ambiente } = values;
if (!URL.canParse(positionals[0] ?? "") || !AMBIENTES.includes(ambiente)) {
  console.error("Uso: pnpm comprobar:ambiente <dirección> [--ambiente local|staging|produccion]");
  process.exit(1);
}
const APP = new URL(positionals[0]);
const publicado = ambiente !== "local";

async function pedir(ruta, base = APP.origin) {
  const r = await fetch(base + ruta, { redirect: "manual", signal: AbortSignal.timeout(15_000) });
  return { estado: r.status, h: r.headers, texto: await r.text() };
}

/** Abre una conexión con esa versión de TLS como máximo. Falso si el servidor no la acepta. */
const aceptaTls = (maxVersion) =>
  new Promise((listo) => {
    const s = connect({
      host: APP.hostname,
      port: Number(APP.port) || 443,
      servername: APP.hostname,
      minVersion: "TLSv1",
      maxVersion,
      ciphers: "DEFAULT@SECLEVEL=0",
      timeout: 10_000,
    });
    const terminar = (acepta) => {
      s.destroy();
      listo(acepta);
    };
    s.once("secureConnect", () => terminar(true));
    s.once("error", () => terminar(false));
    s.once("timeout", () => terminar(false));
  });

const PAGINAS = ["/", "/entrar", "/registro", "/empleos", "/no-existe"];
const PRIVADAS = ["/candidato", "/empresa", "/admin", "/cuenta", "/avisos"];
const INTERNOS = [
  "/.dev.vars",
  "/.env",
  "/.git/config",
  "/wrangler.jsonc",
  "/wrangler.json",
  "/package.json",
  "/server/index.js",
];
const nonceDe = (r) =>
  /'nonce-([^']+)'/.exec(r.h.get("content-security-policy") ?? "")?.[1] ?? null;

/** Cada una regresa lo que está mal; vacío si está bien. */
const REVISIONES = {
  [`Es el ambiente de ${ambiente}`]: async () => {
    const { estado, texto } = await pedir("/api/salud");
    const dice = estado === 200 ? JSON.parse(texto).ambiente : `un ${estado}`;
    return dice === ambiente ? [] : [`dice ${dice}`];
  },
  ...(publicado && {
    "Solo se abre por HTTPS": async () => {
      const mal = [];
      if (APP.protocol !== "https:") return ["la dirección no es https"];
      const sinCandado = await pedir("/", `http://${APP.host}`);
      if (!sinCandado.h.get("location")?.startsWith("https://")) {
        mal.push(`por http contesta ${sinCandado.estado} en vez de mandar a https`);
      }
      if (await aceptaTls("TLSv1.1")) mal.push("acepta TLS 1.1");
      if (!(await aceptaTls("TLSv1.3"))) mal.push("no acepta TLS 1.2 ni 1.3");
      return mal;
    },
    "HSTS dura al menos un año": async () => {
      const hsts = (await pedir("/")).h.get("strict-transport-security") ?? "";
      return Number(/max-age=(\d+)/.exec(hsts)?.[1] ?? 0) >= 31_536_000 ? [] : [hsts || "no viene"];
    },
  }),
  "Encabezados de seguridad en cada página": async () => {
    const revisar = async (ruta) => {
      const { h } = await pedir(ruta);
      const csp = h.get("content-security-policy") ?? "";
      const reglas = {
        "content-security-policy": /script-src 'nonce-[\w+/=]{20,}' 'strict-dynamic'/.test(csp),
        "frame-ancestors": csp.includes("frame-ancestors 'none'"),
        "x-frame-options": h.get("x-frame-options") === "DENY",
        "x-content-type-options": h.get("x-content-type-options") === "nosniff",
        "referrer-policy": h.has("referrer-policy"),
        "permissions-policy": h.get("permissions-policy")?.includes("camera=()"),
        "x-powered-by sobra": !h.has("x-powered-by"),
        "access-control-allow-origin sobra": !h.has("access-control-allow-origin"),
        "la CSP deja conectarse a localhost": !publicado || !csp.includes("localhost"),
      };
      const mal = Object.keys(reglas).filter((k) => !reglas[k]);
      return mal.length ? [`${ruta}: ${mal.join(", ")}`] : [];
    };
    const nonces = [nonceDe(await pedir("/")), nonceDe(await pedir("/"))];
    const repetido = nonces[0] === nonces[1] ? ["el permiso de los scripts no cambia"] : [];
    return [...(await Promise.all(PAGINAS.map(revisar))).flat(), ...repetido];
  },
  "Lo privado manda a entrar": async () => {
    const revisar = async (ruta) => {
      const { estado, h } = await pedir(ruta);
      return h.get("location")?.startsWith("/entrar") ? [] : [`${ruta} contesta ${estado}`];
    };
    return (await Promise.all(PRIVADAS.map(revisar))).flat();
  },
  "No enseña archivos internos": async () => {
    const codigo = /\/assets\/[\w.-]+\.js/.exec((await pedir("/")).texto)?.[0];
    if (!codigo) return ["no encontré el JavaScript de la página"];
    const revisar = async (ruta) =>
      (await pedir(ruta)).estado === 200 ? [`${ruta} se puede bajar`] : [];
    return (await Promise.all([...INTERNOS, `${codigo}.map`].map(revisar))).flat();
  },
  ...(publicado && {
    "Lo de desarrollo no existe": async () => {
      const rutas = ["/video/simulador/x", ...(ambiente === "produccion" ? ["/dev/ui"] : [])];
      const revisar = async (ruta) => {
        const { estado } = await pedir(ruta);
        return estado === 404 ? [] : [`${ruta} contesta ${estado}`];
      };
      return (await Promise.all(rutas.map(revisar))).flat();
    },
    "Turnstile usa su llave de verdad": async () => {
      const { texto } = await pedir("/registro");
      // Cloudflare publica llaves de prueba que siempre aprueban: empiezan con 1x, 2x o 3x.
      if (/\b[123]x0{20}[A-F]{2}\b/.test(texto)) return ["tiene la llave de prueba"];
      return /\b0x[\w-]{20,}/.test(texto) ? [] : ["no encontré la llave en /registro"];
    },
  }),
  "La base contesta": async () => {
    const { estado } = await pedir("/empleos");
    return estado === 200 ? [] : [`/empleos contesta ${estado}`];
  },
  "Los buscadores ven lo que deben": async () => {
    const { texto } = await pedir("/robots.txt");
    const cerrado = /^Disallow: \/\s*$/m.test(texto);
    if (ambiente !== "produccion") return cerrado ? [] : ["deja entrar a los buscadores"];
    if (cerrado) return ["no deja entrar a los buscadores"];
    const mapa = await pedir("/sitemap.xml");
    const ajenas = [...mapa.texto.matchAll(/<loc>([^<]+)<\/loc>/g)].filter(
      ([, url]) => !url.startsWith(`${APP.origin}/`) && url !== APP.origin,
    );
    return mapa.estado === 200 && !ajenas.length
      ? []
      : [ajenas[0] ? `el mapa del sitio lleva a ${ajenas[0][1]}` : `sin mapa: ${mapa.estado}`];
  },
  "Lo que no existe contesta 404": async () => {
    const { estado } = await pedir("/no-existe");
    return estado === 404 ? [] : [`contesta ${estado}`];
  },
};

const resultados = await Promise.all(
  Object.entries(REVISIONES).map(async ([nombre, revisar]) => {
    const mal = await revisar().catch((e) => [`no se pudo revisar: ${e.cause?.code ?? e.message}`]);
    return { nombre, mal };
  }),
);
for (const { nombre, mal } of resultados) {
  console.log(`${mal.length ? "MAL" : "bien"}  ${nombre}`);
  for (const que of mal) console.log(`      ${que}`);
}
const fallas = resultados.filter((r) => r.mal.length).length;
console.log(
  fallas
    ? `\n${fallas} de ${resultados.length} revisiones salieron mal en ${APP.origin}.`
    : `\nTodo bien en ${APP.origin} (${resultados.length} revisiones).`,
);
process.exitCode = fallas ? 1 : 0;
