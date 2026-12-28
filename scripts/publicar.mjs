// Publica la app: la compila para ese ambiente, la sube y revisa que haya quedado bien.
//
//   pnpm publicar staging
//   pnpm publicar produccion            solo desde main, sin cambios sin guardar
//   pnpm publicar staging --ensayo      compila y revisa lo que subiría, sin subir nada
//
// El ambiente se elige AL COMPILAR (CLOUDFLARE_ENV). Con `wrangler deploy` a secas se publicaría la
// configuración local con el nombre de producción: por eso existe este guion (D-172).
import { execSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const REPO = fileURLToPath(new URL("..", import.meta.url));
const [ambiente, opcion] = process.argv.slice(2);
const ensayo = opcion === "--ensayo";

function salir(mensaje) {
  console.error(mensaje);
  process.exit(1);
}
if (!["staging", "produccion"].includes(ambiente) || (opcion && !ensayo)) {
  salir("Uso: pnpm publicar <staging|produccion> [--ensayo]");
}

const git = (orden) => execSync(`git ${orden}`, { cwd: REPO, encoding: "utf8" }).trim();
if (ambiente === "produccion" && !ensayo) {
  if (git("branch --show-current") !== "main") salir("A producción solo se publica desde main.");
  if (git("status --porcelain --untracked-files=no")) salir("Tienes cambios sin guardar.");
  git("fetch origin main");
  if (git("rev-parse HEAD") !== git("rev-parse origin/main")) {
    salir("Tu main no es igual al de GitHub. Actualízalo primero.");
  }
}

function correr(orden, ambienteAlCompilar) {
  const { CLOUDFLARE_ENV: _, ...env } = process.env;
  const r = spawnSync(orden, {
    cwd: `${REPO}/apps/web`,
    shell: true,
    stdio: "inherit",
    env: ambienteAlCompilar ? { ...env, CLOUDFLARE_ENV: ambienteAlCompilar } : env,
  });
  if (r.status !== 0) salir(`\nSe detuvo en: ${orden}`);
}

correr("pnpm build", ambiente);
const { name, vars } = JSON.parse(readFileSync(`${REPO}/apps/web/build/server/wrangler.json`));
if (vars.AMBIENTE !== ambiente) salir(`Se compiló para ${vars.AMBIENTE}, no para ${ambiente}.`);
const pendientes = Object.keys(vars).filter((v) => vars[v] === "PENDIENTE");
console.log(`\n${name}, ambiente ${vars.AMBIENTE}.`);
if (pendientes.length) {
  const mensaje = `Falta poner en wrangler.jsonc: ${pendientes.join(", ")}.`;
  if (!ensayo) salir(mensaje);
  console.log(mensaje);
}

correr(ensayo ? "pnpm exec wrangler deploy --dry-run" : "pnpm exec wrangler deploy");
if (!ensayo)
  correr(`node ../../scripts/comprobar-ambiente.mjs ${vars.URL_APP} --ambiente ${ambiente}`);
