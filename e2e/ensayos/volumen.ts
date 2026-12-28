import { spawnSync } from "node:child_process";

// Datos inventados para que la base local tenga el tamaño de una app en uso. Se reconocen por su id,
// así que borrar solo toca lo que se creó aquí, aunque el ensayo anterior se haya cortado.

const CONTENEDOR = "supabase_db_inarimex";
const EMPRESAS = 40;
export const VACANTES = 2_000;
export const POSTULANTES = 300;

/** El grupo dice qué es: a = empresa, b = sucursal, c = vacante, d = persona, e = postulación. */
const id = (grupo: string, n: number | string) =>
  `('e2e5a000-000${grupo}-4000-8000-' || lpad((${n})::text, 12, '0'))::uuid`;
export const idDeVacante = (n: number) => `e2e5a000-000c-4000-8000-${String(n).padStart(12, "0")}`;

function sql(texto: string): string {
  const r = spawnSync(
    "docker",
    [
      "exec",
      "-i",
      CONTENEDOR,
      "psql",
      "-qAt",
      "-U",
      "supabase_admin",
      "-d",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    // Sin disparadores ni llaves foráneas: no manda correos ni crea cuentas para gente que no existe.
    {
      input: `begin; set local session_replication_role = replica;\n${texto}\ncommit;`,
      encoding: "utf8",
    },
  );
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`La base respondió: ${r.stderr.slice(-1500)}`);
  return r.stdout.trim();
}

export function borrarVolumen(): void {
  const mias = (columna: string) => `${columna}::text like 'e2e5a000-000_-4000-8000-%'`;
  sql(`
delete from public.postulaciones where ${mias("id")};
delete from public.postulacion_eventos where ${mias("postulacion_id")};
delete from public.vacantes where ${mias("id")};
delete from public.sucursales where ${mias("id")};
delete from public.organizacion_plan where ${mias("organizacion_id")};
delete from public.organizaciones where ${mias("id")};
delete from public.candidatos where ${mias("perfil_id")};
delete from public.perfiles where ${mias("id")};`);
}

/** 2,000 vacantes de otras empresas y 300 personas postuladas a la vacante que se mide. */
export function crearVolumen(empresa: string, vacante: string): void {
  sql(`
insert into public.organizaciones (id, nombre_comercial, tipo, sector, municipio, estado_verificacion)
select ${id("a", "n")}, 'E2E Volumen ' || n, 'pyme', (array['salud','restaurantes','escuelas'])[1 + n % 3], 'Toluca', 'verificada'
  from generate_series(1, ${EMPRESAS}) n;
insert into public.sucursales (id, organizacion_id, nombre_corto, municipio, estado, estado_verificacion)
select ${id("b", "n")}, ${id("a", "n")}, 'Centro', 'Toluca', 'activa', 'verificada'
  from generate_series(1, ${EMPRESAS}) n;
insert into public.organizacion_plan (organizacion_id, estado)
select ${id("a", "n")}, 'activo' from generate_series(1, ${EMPRESAS}) n;
insert into public.vacantes (id, organizacion_id, sucursal_id, titulo, sector, descripcion, sueldo_min, sueldo_max,
  turno, contrato, prestaciones, municipio, habilidades, estado, publicada_en, vence_en)
select ${id("c", "n")}, ${id("a", `1 + n % ${EMPRESAS}`)}, ${id("b", `1 + n % ${EMPRESAS}`)},
       (array['Enfermera general','Cocinero','Maestra de primaria','Recepcionista','Mesero'])[1 + n % 5] || ' ' || n,
       (array['salud','restaurantes','escuelas'])[1 + (1 + n % ${EMPRESAS}) % 3],
       repeat('Buscamos a alguien con ganas de aprender y de trabajar en equipo. ', 6),
       9000 + n % 20 * 500, 12000 + n % 20 * 500,
       (array['matutino','vespertino','nocturno','mixto'])[1 + n % 4], 'planta', array['de_ley'],
       (array['Toluca','Nezahualcóyotl','Ecatepec','Naucalpan','Metepec','Texcoco','Chalco','Tlalnepantla'])[1 + n % 8],
       array['Trabajo en equipo','Urgencias'], 'publicada', now() - n * interval '10 minutes', now() + interval '20 days'
  from generate_series(1, ${VACANTES}) n;
insert into public.perfiles (id, rol, nombre)
select ${id("d", "n")}, 'candidato', 'Persona ' || n from generate_series(1, ${POSTULANTES}) n;
insert into public.candidatos (perfil_id, municipio, sector, puesto_deseado, sueldo_min, turnos, habilidades)
select ${id("d", "n")}, 'Toluca', 'salud', 'Enfermera general', 9000, array['matutino'], array['Urgencias']
  from generate_series(1, ${POSTULANTES}) n;
insert into public.postulaciones (id, candidato_id, vacante_id, organizacion_id, estado, coincidencia, creado_en)
select ${id("e", "n")}, ${id("d", "n")}, '${vacante}', '${empresa}',
       (array['enviada','vista','en_revision','descartado'])[1 + n % 4], 40 + n % 60, now() - n * interval '1 hour'
  from generate_series(1, ${POSTULANTES}) n;
-- En una app en uso la base ya conoce sus tablas. Recién llenadas elige mal cómo buscar y tarda 15 veces más.
analyze public.organizaciones, public.sucursales, public.organizacion_plan, public.vacantes,
  public.perfiles, public.candidatos, public.postulaciones;`);
}
