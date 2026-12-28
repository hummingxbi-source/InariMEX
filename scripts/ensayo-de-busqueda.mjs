// Ensayo de la búsqueda de talento con 50,000 perfiles inventados (RNF-13: p95 menor a 800 ms).
// Uso: pnpm ensayo:busqueda   ·   pnpm ensayo:busqueda 10000 usa otra cantidad.
//
// Solo corre contra la base local de Docker. Todo pasa en una transacción que se deshace al final, así
// que los perfiles nunca llegan a guardarse. Usa el mismo escenario que las pruebas de `supabase/tests`.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const CONTENEDOR = "supabase_db_inarimex";
const TOPE_MS = 800;
const VUELTAS = 6;
const perfiles = Number(process.argv[2] ?? 50_000);
if (!Number.isInteger(perfiles) || perfiles < 1 || perfiles > 200_000) {
  console.error("Escribe cuántos perfiles, de 1 a 200000.");
  process.exit(1);
}

const apoyo = (archivo) =>
  readFileSync(new URL(`../supabase/tests/${archivo}`, import.meta.url), "utf8");

const BUSQUEDAS = {
  "Sin filtros": "",
  Sector: "p_sector => 'salud'",
  "Sector y municipio": "p_sector => 'salud', p_municipio => 'Toluca'",
  "Una palabra común": "p_texto => 'enfermera'",
  "Una palabra que no está": "p_texto => 'astronauta'",
  "Todos los filtros":
    "p_texto => 'urgencias', p_sector => 'salud', p_municipio => 'Toluca', p_turno => 'matutino', p_sueldo_hasta => 12000",
  "Página 40": "p_sector => 'salud', p_pagina => 40",
};

const guion = `
\\set ON_ERROR_STOP on
\\o /dev/null
begin;
${apoyo("_apoyo.psql")}
${apoyo("_organizacion.psql")}
-- Sin disparadores ni llaves foráneas: son perfiles que no se van a guardar.
set local session_replication_role = replica;
create temp table gente on commit drop as
  select gen_random_uuid() as id, n from generate_series(1, ${perfiles}) n;
insert into public.perfiles (id, rol, nombre) select id, 'candidato', 'Persona ' || n from gente;
insert into public.candidatos (perfil_id, municipio, sector, puesto_deseado, sueldo_min, turnos, habilidades, resumen, actualizado_en)
select id,
       (array['Toluca','Nezahualcóyotl','Ecatepec','Naucalpan','Metepec','Texcoco','Chalco','Tlalnepantla'])[1 + n % 8],
       (array['salud','restaurantes','escuelas'])[1 + n % 3],
       (array['Enfermera general','Cocinero','Maestra de primaria','Recepcionista','Mesero'])[1 + n % 5],
       8000 + (n % 20) * 500,
       array[(array['matutino','vespertino','nocturno','mixto'])[1 + n % 4]],
       array['Trabajo en equipo', (array['Urgencias','Toma de signos','Cocina fría','Inglés','Caja'])[1 + n % 5]],
       repeat('Tengo experiencia atendiendo a personas y trabajando bajo presión. ', 4),
       now() - n * interval '1 minute'
  from gente;
analyze public.perfiles, public.candidatos;
set local session_replication_role = origin;

create temp table medidas (orden int, nombre text, ms numeric, filas int) on commit drop;
grant insert on medidas to authenticated;
select pruebas.entrar_como(:'duena', 'empresa');
${Object.entries(BUSQUEDAS)
  .map(
    ([nombre, args], i) => `do $ensayo$
declare inicio timestamptz; filas int;
begin
  for vuelta in 1..${VUELTAS} loop
    inicio := clock_timestamp();
    select count(*) into filas from public.buscar_talento(${args});
    insert into medidas values (${i}, '${nombre}', extract(epoch from clock_timestamp() - inicio) * 1000, filas);
  end loop;
end;
$ensayo$;`,
  )
  .join("\n")}
select pruebas.salir();
\\o
\\pset format unaligned
\\pset tuples_only on
select nombre || '|' || round(percentile_cont(0.5) within group (order by ms)::numeric) || '|'
       || round(percentile_cont(0.95) within group (order by ms)::numeric) || '|' || max(filas)
  from medidas group by orden, nombre order by orden;
rollback;
-- Lo que se deshizo deja espacio ocupado: se compacta para que la base quede como estaba.
vacuum (full, analyze) public.perfiles, public.candidatos;
`;

const r = spawnSync(
  "docker",
  ["exec", "-i", CONTENEDOR, "psql", "-qX", "-U", "supabase_admin", "-d", "postgres"],
  { input: guion, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 },
);
if (r.error || r.status !== 0) {
  console.error(r.error?.message ?? r.stderr);
  console.error(
    "No se pudo correr el ensayo. ¿Está prendida la base local? (pnpm exec supabase start)",
  );
  process.exit(1);
}

const medidas = r.stdout
  .split("\n")
  .map((l) => l.trim().split("|"))
  .filter((c) => c.length === 4);
if (medidas.length !== Object.keys(BUSQUEDAS).length) {
  console.error(`Esperaba ${Object.keys(BUSQUEDAS).length} medidas y llegaron ${medidas.length}.`);
  process.exit(1);
}

console.log(`Búsqueda de talento con ${perfiles.toLocaleString("es-MX")} perfiles:\n`);
console.log("  mitad     p95   filas  búsqueda");
for (const [nombre, mitad, p95, filas] of medidas) {
  console.log(
    `${mitad.padStart(5)} ms ${p95.padStart(5)} ms ${filas.padStart(6)}  ${nombre}${Number(p95) >= TOPE_MS ? "  ← pasa del tope" : ""}`,
  );
}
const lentas = medidas.filter(([, , p95]) => Number(p95) >= TOPE_MS).length;
console.log(
  lentas === 0
    ? `\nTodas bajan de ${TOPE_MS} ms (RNF-13), en esta computadora y sin contar la red.`
    : `\n${lentas} pasan de ${TOPE_MS} ms (RNF-13).`,
);
process.exit(lentas === 0 ? 0 : 1);
