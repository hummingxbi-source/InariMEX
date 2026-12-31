// ¿Supabase publicado tiene los mismos ajustes que el repositorio? El panel no los toma solo (D-175).
//
//   pnpm comprobar:supabase <proyecto>                      espera producción
//   pnpm comprobar:supabase <proyecto> --ambiente staging
//
// <proyecto> son las 20 letras de su dirección en supabase.com. Usa SUPABASE_ACCESS_TOKEN: un token
// personal (supabase.com/dashboard/account/tokens) que se borra al terminar.
// Solo lee, y nunca enseña llaves ni contraseñas: de lo que no está en esta lista, no dice nada.
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    ambiente: { type: "string", default: "produccion" },
    // Para ensayar contra un servidor simulado. Solo en esta computadora: ahí va el token.
    api: { type: "string", default: "https://api.supabase.com" },
  },
});
const { ambiente, api } = values;
const proyecto = positionals[0] ?? "";
const token = process.env.SUPABASE_ACCESS_TOKEN;
const local = URL.canParse(api) && ["localhost", "127.0.0.1"].includes(new URL(api).hostname);
if (
  !/^[a-z]{20}$/.test(proyecto) ||
  !["staging", "produccion"].includes(ambiente) ||
  !(api === "https://api.supabase.com" || local)
) {
  console.error("Uso: pnpm comprobar:supabase <proyecto> [--ambiente staging|produccion]");
  process.exit(1);
}
if (!token) {
  console.error("Falta SUPABASE_ACCESS_TOKEN.");
  process.exit(1);
}

const raiz = new URL("../", import.meta.url);
const leer = (ruta) => readFileSync(new URL(ruta, raiz), "utf8");
/** JSON con comentarios y comas de más, sin tocar lo que va entre comillas. */
const leerJsonc = (ruta) => {
  const quitar = (texto, patron) =>
    texto.replace(new RegExp(`("(?:\\\\.|[^"\\\\])*")|${patron}`, "g"), (_, t) => t ?? "");
  const limpio = quitar(leer(ruta), String.raw`\/\/.*|\/\*[\s\S]*?\*\/`);
  return JSON.parse(quitar(limpio, String.raw`,(?=\s*[}\]])`));
};
const repo = leerJsonc("supabase/config.jsonc");
const urlApp = leerJsonc("apps/web/wrangler.jsonc").env[ambiente].vars.URL_APP;

async function pedir(ruta) {
  const r = await fetch(`${api}/v1/projects/${proyecto}/${ruta}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20_000),
  });
  if (!r.ok) throw new Error(`Supabase contesta ${r.status}`);
  return r.json();
}
const acceso = pedir("config/auth");
acceso.catch(() => {});

/** Compara campo por campo: [ajuste publicado, lo que se espera]. */
const comparar = (real, esperado) =>
  Object.entries(esperado)
    .filter(([campo, valor]) => (real[campo] ?? null) !== valor)
    .map(([campo, valor]) => `${campo} es ${JSON.stringify(real[campo])} y debe ser ${valor}`);
const lista = (texto) =>
  (texto ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean)
    .toSorted()
    .join(",");
const sinEspacios = (texto) => (texto ?? "").replace(/\s+/g, " ").trim();

const { auth } = repo;

/** Cada una regresa lo que está mal; vacío si está bien. */
const REVISIONES = {
  "Contraseñas y registro": async () =>
    comparar(await acceso, {
      disable_signup: !auth.enable_signup,
      password_min_length: auth.minimum_password_length,
      security_manual_linking_enabled: auth.enable_manual_linking,
      security_update_password_require_reauthentication: auth.email.secure_password_change,
      mailer_autoconfirm: !auth.email.enable_confirmations,
      mailer_secure_email_change_enabled: auth.email.double_confirm_changes,
      mailer_otp_length: auth.email.otp_length,
      mailer_otp_exp: auth.email.otp_expiry,
    }),
  "Sesiones y segundo factor": async () =>
    comparar(await acceso, {
      jwt_exp: auth.jwt_expiry,
      refresh_token_rotation_enabled: auth.enable_refresh_token_rotation,
      security_refresh_token_reuse_interval: auth.refresh_token_reuse_interval,
      mfa_totp_enroll_enabled: auth.mfa.totp.enroll_enabled,
      mfa_totp_verify_enabled: auth.mfa.totp.verify_enabled,
      mfa_phone_enroll_enabled: auth.mfa.phone.enroll_enabled,
      mfa_phone_verify_enabled: auth.mfa.phone.verify_enabled,
    }),
  "Solo se entra con correo": async () => {
    const real = await acceso;
    const prendidos = Object.keys(real).filter(
      (c) => /^external_.+_enabled$/.test(c) && real[c] && c !== "external_email_enabled",
    );
    return [
      ...(real.external_email_enabled ? [] : ["el correo está apagado"]),
      ...prendidos.map((c) => `${c} está prendido`),
    ];
  },
  "Contraseñas filtradas": async () =>
    (await acceso).password_hibp_enabled ? [] : ["la revisión está apagada (pide el plan Pro)"],
  "Límites de acceso": async () => {
    const real = await acceso;
    const minimos = {
      rate_limit_otp: auth.rate_limit.sign_in_sign_ups,
      rate_limit_verify: auth.rate_limit.token_verifications,
      rate_limit_token_refresh: auth.rate_limit.token_refresh,
      // El del repositorio (2 por hora) es para pruebas: publicado, casi nadie podría registrarse.
      rate_limit_email_sent: 100,
    };
    // Sin esto, toda la app comparte los límites de una sola conexión (D-176).
    const porPersona = real.security_sb_forwarded_for_enabled
      ? []
      : ["security_sb_forwarded_for_enabled está apagado: los límites son de toda la app"];
    const bajos = Object.entries(minimos)
      .filter(([campo, minimo]) => !(real[campo] >= minimo))
      .map(([campo, minimo]) => `${campo} es ${real[campo]} y debe ser ${minimo} o más`);
    return [...porPersona, ...bajos];
  },
  "Direcciones de los enlaces": async () => {
    if (!URL.canParse(urlApp)) return [`falta URL_APP de ${ambiente} en wrangler.jsonc`];
    const real = await acceso;
    const ajenas = lista(real.uri_allow_list)
      .split(",")
      .filter((u) => u && u !== urlApp && !u.startsWith(`${urlApp}/`));
    return [
      ...(real.site_url?.replace(/\/$/, "") === urlApp
        ? []
        : [`site_url es ${real.site_url} y debe ser ${urlApp}`]),
      ...ajenas.map((u) => `uri_allow_list deja mandar a ${u}`),
    ];
  },
  "Correos de acceso": async () => {
    const real = await acceso;
    const mal = real.smtp_host
      ? []
      : ["sin SMTP propio: Supabase solo manda unos cuantos por hora"];
    for (const [nombre, { subject, content_path }] of Object.entries(auth.email.template)) {
      if (real[`mailer_subjects_${nombre}`] !== subject) mal.push(`${nombre}: otro asunto`);
      const texto = real[`mailer_templates_${nombre}_content`];
      if (sinEspacios(texto) !== sinEspacios(leer(content_path))) {
        mal.push(`${nombre}: no es ${content_path}`);
      }
    }
    return mal;
  },
  "La base solo enseña lo que debe": async () => {
    const real = await pedir("postgrest");
    const mal = comparar(real, { max_rows: repo.api.max_rows });
    const esquemas = lista(repo.api.schemas.join(","));
    if (lista(real.db_schema) !== esquemas) {
      mal.push(`enseña ${real.db_schema} y debe enseñar solo ${esquemas}`);
    }
    return mal;
  },
  "La base solo acepta conexiones cifradas": async () =>
    (await pedir("ssl-enforcement")).currentConfig?.database ? [] : ["acepta conexiones sin SSL"],
  "Ningún archivo es público": async () =>
    (await pedir("storage/buckets")).filter((b) => b.public).map((b) => `${b.name} es público`),
  ...(ambiente === "produccion" && {
    "Hay un respaldo de hace menos de 2 días": async () => {
      const { backups, pitr_enabled } = await pedir("database/backups");
      const desde = Date.now() - 2 * 24 * 3_600_000;
      const hay = backups.some(
        (b) => b.status === "COMPLETED" && Date.parse(b.inserted_at) > desde,
      );
      return hay || pitr_enabled ? [] : ["no hay"];
    },
  }),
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
    ? `\n${fallas} de ${resultados.length} revisiones salieron mal en ${ambiente}.`
    : `\nTodo bien en ${ambiente} (${resultados.length} revisiones).`,
);
process.exitCode = fallas ? 1 : 0;
