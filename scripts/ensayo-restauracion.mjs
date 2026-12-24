// Ensayo de restauración (RNF-22): copia la base LOCAL, la restaura en un contenedor nuevo y revisa
// que no falte nada. No toca tu base: solo la lee. Uso: pnpm ensayo:restaurar
//
// Comprueba que un respaldo lógico basta para levantar la base completa con sus permisos. No prueba
// el botón de restaurar de Supabase: eso se ensaya en staging (docs/operacion.md, sección 4).
import { spawnSync } from "node:child_process";
import { closeSync, mkdtempSync, openSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ORIGEN = "supabase_db_inarimex";
const COPIA = `inarimex_ensayo_${process.pid}`;
const BASE = "restaurada";
const ESQUEMAS = ["public", "privado", "auth", "storage", "supabase_migrations"];
const lista = ESQUEMAS.map((e) => `'${e}'`).join(",");

function docker(args, opciones = {}) {
  const r = spawnSync("docker", args, { encoding: "utf8", maxBuffer: 1 << 28, ...opciones });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`docker ${args[0]} falló:\n${String(r.stderr).slice(-3000)}`);
  return String(r.stdout ?? "").trim();
}

const consultar = (contenedor, base, sql) =>
  docker(
    [
      "exec",
      "-i",
      contenedor,
      "psql",
      "-U",
      "supabase_admin",
      "-d",
      base,
      "-v",
      "ON_ERROR_STOP=1",
      "-At",
    ],
    {
      input: sql,
    },
  );

// Una línea por cosa que debe quedar igual. Los renglones se comparan por contenido, no solo por
// cantidad, y las políticas, funciones y permisos por su definición. Un permiso sin escribir vale lo
// mismo que el de fábrica, así que se compara con ese (acldefault).
const HUELLA = `
set search_path = '';
select format('select %L || (select count(*) || '' '' || coalesce(md5(string_agg(h, '''' order by h)), ''vacía'') from (select md5(t::text) h from %I.%I t) x);',
  'datos ' || schemaname || '.' || tablename || ' ', schemaname, tablename)
  from pg_catalog.pg_tables where schemaname in (${lista}) order by 1
\\gexec
select 'política ' || schemaname || '.' || tablename || '.' || policyname || ' ' || md5(row(permissive, roles, cmd, qual, with_check)::text)
  from pg_catalog.pg_policies where schemaname in (${lista}) order by 1;
select 'rls ' || c.oid::regclass || ' ' || c.relrowsecurity || ' ' || c.relforcerowsecurity || ' ' || coalesce((select string_agg(a::text, ',' order by a::text) from unnest(coalesce(c.relacl, pg_catalog.acldefault('r', c.relowner))) a), '')
  from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
 where n.nspname in (${lista}) and c.relkind in ('r', 'p', 'v') order by 1;
select 'función ' || p.oid::regprocedure || ' ' || md5(pg_catalog.pg_get_functiondef(p.oid)) || ' ' || coalesce((select string_agg(a::text, ',' order by a::text) from unnest(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a), '')
  from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
 where n.nspname in (${lista}) and p.prokind = 'f' order by 1;
select 'disparador ' || t.tgrelid::regclass || ' ' || md5(pg_catalog.pg_get_triggerdef(t.oid)) || ' ' || t.tgenabled::text
  from pg_catalog.pg_trigger t join pg_catalog.pg_class c on c.oid = t.tgrelid join pg_catalog.pg_namespace n on n.oid = c.relnamespace
 where not t.tgisinternal and n.nspname in (${lista}) order by 1;
select 'regla ' || k.conrelid::regclass || '.' || k.conname || ' ' || md5(pg_catalog.pg_get_constraintdef(k.oid)) || ' ' || k.convalidated
  from pg_catalog.pg_constraint k join pg_catalog.pg_namespace n on n.oid = k.connamespace
 where n.nspname in (${lista}) and k.conrelid <> 0 order by 1;
select 'índice ' || schemaname || '.' || indexname || ' ' || md5(indexdef)
  from pg_catalog.pg_indexes where schemaname in (${lista}) order by 1;
`;

const carpeta = mkdtempSync(join(tmpdir(), "inarimex-ensayo-"));
const archivo = join(carpeta, "respaldo.dump");
const inicio = Date.now();
const segundos = () => `${((Date.now() - inicio) / 1000).toFixed(0)} s`;
let creado = false;

try {
  const imagen = docker(["inspect", ORIGEN, "--format", "{{.Config.Image}}"]);

  const salida = openSync(archivo, "w");
  docker(
    [
      "exec",
      ORIGEN,
      "pg_dump",
      "-U",
      "supabase_admin",
      "-d",
      "postgres",
      "-Fc",
      ...ESQUEMAS.flatMap((e) => ["-n", e]),
    ],
    { stdio: ["ignore", salida, "pipe"] },
  );
  closeSync(salida);
  const antes = consultar(ORIGEN, "postgres", HUELLA);
  console.log(
    `1. Respaldo listo: ${(statSync(archivo).size / 1024).toFixed(0)} KB (${segundos()})`,
  );

  docker([
    "run",
    "-d",
    "--rm",
    "--network",
    "none",
    "--name",
    COPIA,
    "-e",
    "POSTGRES_PASSWORD=ensayo",
    imagen,
  ]);
  creado = true;
  // La imagen se reinicia una vez al prepararse: se espera a la segunda, la que ya usa la red.
  for (let i = 0; ; i++) {
    const r = spawnSync("docker", [
      "exec",
      COPIA,
      "pg_isready",
      "-h",
      "127.0.0.1",
      "-U",
      "supabase_admin",
    ]);
    if (r.status === 0) break;
    if (i >= 90) throw new Error("La base nueva no arrancó en 90 segundos");
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
  }
  console.log(`2. Base nueva encendida, sin red (${segundos()})`);

  consultar(
    COPIA,
    "postgres",
    `create database ${BASE} template template0;
\\c ${BASE}
drop schema public;
create schema extensions;
create extension "uuid-ossp" schema extensions;
create extension pgcrypto schema extensions;`,
  );
  const entrada = openSync(archivo, "r");
  docker(
    ["exec", "-i", COPIA, "pg_restore", "-U", "supabase_admin", "-d", BASE, "--exit-on-error"],
    { stdio: [entrada, "pipe", "pipe"] },
  );
  closeSync(entrada);
  console.log(`3. Respaldo restaurado sin errores (${segundos()})`);

  const despues = consultar(COPIA, BASE, HUELLA);
  const a = new Set(antes.split("\n"));
  const b = new Set(despues.split("\n"));
  const distintas = [...a].filter((x) => !b.has(x)).map((x) => `falta o cambió: ${x}`);
  distintas.push(...[...b].filter((x) => !a.has(x)).map((x) => `no estaba así: ${x}`));
  const cuenta = (tipo) => [...a].filter((x) => x.startsWith(`${tipo} `)).length;
  if (!cuenta("datos") || !cuenta("política")) throw new Error("La huella salió vacía");
  if (distintas.length) {
    console.error(distintas.slice(0, 40).join("\n"));
    throw new Error(`La copia no quedó igual: ${distintas.length} diferencias`);
  }
  console.log(
    `4. Todo igual: ${cuenta("datos")} tablas, ${cuenta("política")} políticas, ${cuenta("función")} funciones, ` +
      `${cuenta("disparador")} disparadores, ${cuenta("regla")} reglas y ${cuenta("índice")} índices (${segundos()})`,
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  // Solo se borra lo que creó este ensayo.
  if (creado) spawnSync("docker", ["rm", "-f", COPIA]);
  rmSync(carpeta, { recursive: true, force: true });
}
