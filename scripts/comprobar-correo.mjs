// ¿El dominio puede mandar correos sin caer en spam? Revisa SPF, DKIM y DMARC (REQUERIMIENTOS 6, D-196).
//
//   pnpm comprobar:correo                       el dominio con el que manda la app
//   pnpm comprobar:correo otro-dominio.com
//   pnpm comprobar:correo --regreso rebotes     si en Resend no se dejó "send"
//
// Solo consulta registros públicos: no manda correos ni usa llaves. Que los valores sean los de nuestra
// cuenta solo lo sabe Resend: ahí el dominio debe decir "Verified".
import { createPublicKey } from "node:crypto";
import { Resolver } from "node:dns/promises";
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    regreso: { type: "string", default: "send" },
    // Se pregunta afuera: la red local puede tener respuestas viejas. Se cambia para ensayar.
    dns: { type: "string", default: "1.1.1.1" },
  },
});
const codigo = readFileSync(
  new URL("../apps/web/server/nucleo/correo.ts", import.meta.url),
  "utf8",
);
const dominio = positionals[0] ?? /correo: "[^"@]+@([^"]+)"/.exec(codigo)?.[1] ?? "";
const etiqueta = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;
if (
  positionals.length > 1 ||
  !dominio.includes(".") ||
  ![...dominio.split("."), values.regreso].every((parte) => etiqueta.test(parte))
) {
  console.error("Uso: pnpm comprobar:correo [dominio] [--regreso send]");
  process.exit(1);
}

const resolver = new Resolver({ timeout: 4_000, tries: 2 });
resolver.setServers([values.dns]);
/** Que no exista es una respuesta; que el servidor falle, no. */
const sinRegistro = (error) => {
  if (error.code === "ENOTFOUND" || error.code === "ENODATA") return [];
  throw error;
};
const textos = async (nombre) =>
  // Un texto largo llega en pedazos.
  (await resolver.resolveTxt(nombre).catch(sinRegistro)).map((pedazos) => pedazos.join(""));
const buzones = async (nombre) =>
  (await resolver.resolveMx(nombre).catch(sinRegistro)).map((mx) => mx.exchange.toLowerCase());
/** "v=DMARC1; p=none" → { v: "DMARC1", p: "none" } */
const partes = (texto) =>
  Object.fromEntries(
    texto
      .split(";")
      .map((parte) => parte.split(/=(.*)/s, 2).map((t) => t.trim()))
      .filter(([clave]) => clave)
      .map(([clave, valor]) => [clave.toLowerCase(), valor ?? ""]),
  );
const esSpf = (texto) => /^v=spf1( |$)/i.test(texto);
const esDmarc = (texto) => /^v=DMARC1\s*(;|$)/.test(texto);

const regreso = `${values.regreso}.${dominio}`;

/** Cada una regresa lo que está mal y lo que conviene mejorar. */
const REVISIONES = {
  "DKIM: los correos van firmados": async () => {
    const nombre = `resend._domainkey.${dominio}`;
    const llaves = (await textos(nombre)).map(partes).filter((t) => "p" in t);
    if (llaves.length !== 1) {
      return { mal: [`${nombre} tiene ${llaves.length} llaves y debe tener 1`] };
    }
    if (!llaves[0].p) return { mal: [`${nombre} está vacía: la llave se dio de baja`] };
    try {
      const der = Buffer.from(llaves[0].p.replace(/\s/g, ""), "base64");
      const llave = createPublicKey({ key: der, format: "der", type: "spki" });
      const bits = llave.asymmetricKeyDetails?.modulusLength ?? 0;
      return bits < 1024 ? { mal: [`la llave es de ${bits} bits`] } : {};
    } catch {
      return { mal: [`${nombre} está incompleta o mal copiada`] };
    }
  },
  "SPF: Resend tiene permiso de mandar": async () => {
    const reglas = (await textos(regreso)).filter(esSpf);
    // Con dos, los buzones no hacen caso a ninguna.
    if (reglas.length !== 1) {
      return { mal: [`${regreso} tiene ${reglas.length} reglas SPF y debe tener 1`] };
    }
    const terminos = reglas[0].toLowerCase().split(/\s+/);
    return {
      mal: [
        ...(terminos.includes("include:amazonses.com") ? [] : ["falta include:amazonses.com"]),
        ...(terminos.some((t) => t === "~all" || t === "-all")
          ? []
          : ["no termina en ~all ni -all: cualquiera podría mandar"]),
      ],
    };
  },
  "Los rebotes regresan a Resend": async () => {
    const destinos = await buzones(regreso);
    const bien =
      destinos.length === 1 && /^feedback-smtp\.[a-z0-9-]+\.amazonses\.com$/.test(destinos[0]);
    if (bien) return {};
    return { mal: [`el MX de ${regreso} es ${destinos.join(", ") || "ninguno"}`] };
  },
  "DMARC: qué hacer con quien nos imita": async () => {
    const nombre = `_dmarc.${dominio}`;
    const reglas = (await textos(nombre)).filter(esDmarc);
    if (reglas.length !== 1) {
      return { mal: [`${nombre} tiene ${reglas.length} reglas y debe tener 1`] };
    }
    const { p = "", rua, pct } = partes(reglas[0]);
    const politica = p.toLowerCase();
    if (!["none", "quarantine", "reject"].includes(politica)) {
      return { mal: [`p=${p} no existe: debe ser none, quarantine o reject`] };
    }
    return {
      ojo: [
        ...(politica === "none"
          ? ["p=none solo mira. Después de la beta, súbela a quarantine"]
          : []),
        ...(rua ? [] : ["sin rua no llegan los reportes de quién manda en nuestro nombre"]),
        ...(pct && pct !== "100" ? [`pct=${pct}: no aplica a todos los correos`] : []),
      ],
    };
  },
  "El dominio principal": async () => {
    const reglas = (await textos(dominio)).filter(esSpf);
    const destinos = await buzones(dominio);
    return {
      mal: reglas.length > 1 ? [`${dominio} tiene ${reglas.length} reglas SPF: junta en una`] : [],
      ojo: destinos.length ? [] : ["sin MX: a quien conteste un correo le va a rebotar"],
    };
  },
};

const resultados = await Promise.all(
  Object.entries(REVISIONES).map(async ([nombre, revisar]) => {
    const { mal = [], ojo = [] } = await revisar().catch((e) => ({
      mal: [`no se pudo revisar: ${e.code ?? e.message}`],
    }));
    return { nombre, mal, ojo };
  }),
);
console.log(`${dominio}\n`);
for (const { nombre, mal, ojo } of resultados) {
  console.log(`${mal.length ? "MAL " : ojo.length ? "ojo " : "bien"}  ${nombre}`);
  for (const que of [...mal, ...ojo]) console.log(`      ${que}`);
}
const fallas = resultados.filter((r) => r.mal.length).length;
console.log(
  fallas
    ? `\n${fallas} de ${resultados.length} revisiones salieron mal. No mandes correos todavía.`
    : `\nEl dominio puede mandar correos (${resultados.length} revisiones).`,
);
process.exitCode = fallas ? 1 : 0;
