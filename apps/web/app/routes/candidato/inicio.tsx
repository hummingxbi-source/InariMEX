import { clasesBoton, Tarjeta } from "@inarimex/ui";
import { data, Link } from "react-router";
import { calcularProgreso, pasoDelProceso } from "../../../server/dominios/candidato";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { NOMBRE_GRADO, PASOS } from "../../features/cv/textos";
import { useMensajesNuevos } from "../../features/postulaciones/vistos";
import { CarruselBienvenida } from "../../features/recorrido/CarruselBienvenida";
import { InvitacionInstalar } from "../../features/recorrido/InvitacionInstalar";
import { LogoEmpresa, urlDeLogo } from "../../features/vacantes/Marca";
import {
  CartelParaTi,
  PublicacionVacante,
  type VacanteDeInicio,
} from "../../features/vacantes/ParaTi";
import { NOMBRE_EXPERIENCIA } from "../../features/vacantes/textos";
import type { Route } from "./+types/inicio";
import {
  encabezadosPrivados,
  entrarComoCandidato,
  guardadasDelCandidato,
  postulacionesDelCandidato,
  vacantesParaTi,
} from "./acceso.server";

// Inicio del candidato (Parte A).
// - Primera vez (CV en 0%): carrusel de bienvenida con el zorro; al final, "Empezar mi CV".
// - CV a medias: lo que le falta, con un solo botón para seguir.
// - CV listo: aviso si una empresa le escribió, carteles de las que más le quedan (85% o más) y,
//   abajo, todas las demás de su sector para seguir bajando (RF-30).

/** Desde aquí una vacante "te queda muy bien" y sube a los carteles de arriba. */
const MUY_BIEN = 85;

export function meta(_: Route.MetaArgs) {
  return [{ title: "Mi inicio · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  const { cv, vacantes } = await vacantesParaTi(request, env, acceso);
  const progreso = calcularProgreso(cv);
  const [guardadas, postulaciones] = progreso.completo
    ? await Promise.all([
        guardadasDelCandidato(env, acceso).ids(),
        postulacionesDelCandidato(env, acceso).conMensajes(),
      ])
    : [[], []];
  const lista: VacanteDeInicio[] = vacantes.map((v) => ({
    id: v.id,
    titulo: v.titulo,
    empresaNombre: v.empresaNombre,
    municipio: v.municipio,
    sueldoMin: v.sueldoMin,
    sueldoMax: v.sueldoMax,
    turno: v.turno,
    publicadaEn: v.publicadaEn,
    porcentaje: v.coincidencia.porcentaje,
    piden: [
      v.escolaridadMin ? NOMBRE_GRADO[v.escolaridadMin] : null,
      v.experienciaMinMeses > 0 ? NOMBRE_EXPERIENCIA[v.experienciaMinMeses] : "Sin experiencia",
      ...v.habilidades.slice(0, 2),
    ].filter((x): x is string => Boolean(x)),
    guardada: guardadas.includes(v.id),
    logoUrl: urlDeLogo(v.id, v.empresaTieneLogo),
  }));
  const logoPorVacante = new Map(lista.map((v) => [v.id, v.logoUrl]));
  // Las de 85% o más van arriba en carteles; si ninguna llega, las 3 que más le quedan.
  const muyBien = lista.filter((v) => (v.porcentaje ?? 0) >= MUY_BIEN);
  const arriba = muyBien.length > 0 ? muyBien : lista.slice(0, 3);
  return data(
    {
      nombre: cv.nombre,
      tieneFoto: cv.tieneFoto,
      progreso,
      arriba,
      todasMuyBien: muyBien.length > 0,
      demas: lista.slice(arriba.length),
      mensajes: postulaciones
        .filter((p) => p.mensaje && pasoDelProceso(p.estado) < 3)
        .map((p) => ({
          postulacionId: p.id,
          fecha: p.mensaje?.fecha ?? "",
          empresaNombre: p.empresaNombre,
          titulo: p.titulo,
          logoUrl: logoPorVacante.get(p.vacanteId) ?? null,
        })),
    },
    { headers: acceso.encabezados },
  );
}

export default function InicioCandidato({ loaderData }: Route.ComponentProps) {
  const { nombre, tieneFoto, progreso, arriba, todasMuyBien, demas, mensajes } = loaderData;
  const primerNombre = nombre?.split(" ")[0];
  const siguiente = PASOS.find((p) => p.clave === progreso.siguiente) ?? PASOS[0];
  const nuevos = useMensajesNuevos(mensajes);
  const aviso = mensajes.find((m) => nuevos.has(m.postulacionId));

  if (progreso.porcentaje === 0) {
    return (
      <MarcoCandidato pestana="inicio">
        <CarruselBienvenida primerNombre={primerNombre} />
      </MarcoCandidato>
    );
  }

  if (!progreso.completo) {
    return (
      <MarcoCandidato pestana="inicio">
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">
          {primerNombre ? `Hola, ${primerNombre}` : "Hola"}
        </h1>
        <div className="flex flex-col gap-5 rounded-tarjeta bg-navy-900 p-5 sm:p-6">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-semibold tracking-wide text-orange uppercase">
              Tu CV · {progreso.porcentaje}%
            </p>
            <h2 className="text-xl font-semibold text-paper">
              Te falta: {siguiente?.titulo.toLowerCase()}
            </h2>
            <p className="text-paper">
              Con el CV completo te postulas en un clic, sin volver a llenar nada.
            </p>
          </div>
          <Link
            to={siguiente?.ruta ?? "/candidato/cv/datos"}
            className={clasesBoton("principal", true)}
          >
            Continuar mi CV
          </Link>
        </div>
        <InvitacionInstalar modo="siempre" />
      </MarcoCandidato>
    );
  }

  const total = arriba.length + demas.length;
  return (
    <MarcoCandidato pestana="inicio">
      <header className="flex items-start justify-between gap-3">
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight text-navy">
          {primerNombre ? `Hola, ${primerNombre}.` : "Hola."}
          <br />
          <span className="font-medium text-ink-soft">
            {total === 1 ? "1 vacante para ti." : `${total} vacantes para ti.`}
          </span>
        </h1>
        <Link
          to="/candidato/cv"
          aria-label="Mi CV"
          className="flex shrink-0 items-center gap-2 rounded-full border border-mist bg-paper-2 py-1 pr-3 pl-1 text-sm font-semibold text-navy"
        >
          {tieneFoto ? (
            <img src="/candidato/cv/foto" alt="" className="size-8 rounded-full object-cover" />
          ) : (
            <span aria-hidden="true" className="size-2.5 rounded-full bg-cumple" />
          )}
          CV listo
        </Link>
      </header>

      {aviso && (
        <Link
          to={`/candidato/postulaciones/${aviso.postulacionId}`}
          className="flex items-center gap-3 rounded-[16px] bg-navy-900 py-3 pr-4 pl-3 text-paper"
        >
          <LogoEmpresa empresa={aviso.empresaNombre} logoUrl={aviso.logoUrl} tamano="chico" borde />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex items-center gap-2 font-semibold">
              <span aria-hidden="true" className="size-2 rounded-full bg-no-cumple" />
              Mensaje nuevo
            </span>
            <span className="truncate text-sm text-sky-200">
              {aviso.empresaNombre} · {aviso.titulo}
            </span>
          </span>
          <span aria-hidden="true" className="text-xl text-orange">
            ›
          </span>
        </Link>
      )}

      {arriba.length === 0 ? (
        <Tarjeta className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold text-navy">Vacantes para ti</h2>
          <p className="text-ink-soft">
            Aquí te mostraré las vacantes de tu sector y tu zona. En cuanto salga una, te aviso por
            correo.
          </p>
        </Tarjeta>
      ) : (
        <section className="flex flex-col gap-3" aria-labelledby="muy-bien">
          <h2 id="muy-bien" className="text-lg font-semibold text-navy">
            {todasMuyBien ? "Te quedan muy bien" : "Las que más te quedan"}
          </h2>
          <div className="carrusel -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-1">
            {arriba.map((v) => (
              <CartelParaTi key={v.id} v={v} />
            ))}
          </div>
        </section>
      )}

      {demas.length > 0 && (
        <section className="flex flex-col gap-5" aria-labelledby="mas">
          <h2 id="mas" className="text-sm font-semibold tracking-wide text-ink-muted uppercase">
            Más vacantes para ti
          </h2>
          {demas.map((v) => (
            <PublicacionVacante key={v.id} v={v} />
          ))}
        </section>
      )}

      {/* RF-91: siempre disponible aquí mientras no esté instalada, aunque antes dijera "Ahora no". */}
      <InvitacionInstalar modo="siempre" />
    </MarcoCandidato>
  );
}
