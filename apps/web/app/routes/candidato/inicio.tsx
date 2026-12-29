import { clasesBoton, unir } from "@inarimex/ui";
import { data, Link } from "react-router";
import {
  atajosDeBusqueda,
  calcularProgreso,
  pasoDelProceso,
} from "../../../server/dominios/candidato";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { PASOS } from "../../features/cv/textos";
import { AvisoInvitacion, aResumenInvitacion } from "../../features/postulaciones/Invitaciones";
import { useMensajesNuevos } from "../../features/postulaciones/vistos";
import { CabeceraInicio } from "../../features/recorrido/CabeceraInicio";
import { CarruselBienvenida } from "../../features/recorrido/CarruselBienvenida";
import { InvitacionInstalar } from "../../features/recorrido/InvitacionInstalar";
import { SIN_VACANTES_PARA_TI } from "../../features/recorrido/textos";
import { ZorroDice } from "../../features/recorrido/Zorro";
import { BuscadorInicio } from "../../features/vacantes/BuscadorInicio";
import { LogoEmpresa, urlDeLogo } from "../../features/vacantes/Marca";
import {
  enQueCoincides,
  type ResumenParaTi,
  TarjetaParaTi,
  TarjetaPrincipal,
} from "../../features/vacantes/ParaTi";
import type { Route } from "./+types/inicio";
import {
  busquedaDelCandidato,
  cvDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
  guardadasDelCandidato,
  invitacionesDelCandidato,
  postulacionesDelCandidato,
  vacanteDelCandidato,
} from "./acceso.server";

// Inicio del candidato (Parte A, D-036). Enseña solo lo que sirve para decidir qué sigue:
// - Primera vez (CV en 0%): carrusel de bienvenida con el zorro; al final, "Empezar mi CV".
// - CV a medias: lo que le falta, con un solo botón para seguir, y abajo vacantes de su sector.
// - CV listo: buscar, el mensaje o la invitación de una empresa si hay (RF-116), la vacante que más le queda y unas cuantas
//   más hacia abajo, de 40 % o más (D-131). La lista completa está en la pestaña Vacantes.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Mi inicio · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  const cv = await cvDelCandidato(request, env, acceso);
  const progreso = calcularProgreso(cv);
  const busqueda = busquedaDelCandidato(env, acceso);
  const [conteo, recomendadas, guardadas, postulaciones, invitaciones] = await Promise.all([
    busqueda.resumen(),
    busqueda.paraInicio(cv),
    guardadasDelCandidato(env, acceso).ids(),
    progreso.completo ? postulacionesDelCandidato(env, acceso).conMensajes() : [],
    invitacionesDelCandidato(env, acceso).vigentes(),
  ]);
  const [principal, ...siguientes] = recomendadas.vacantes;
  const mensajes = postulaciones.filter((p) => p.mensaje && pasoDelProceso(p.estado) < 3);
  const [conRazones, conMensaje] = await Promise.all([
    // De la principal se dice en qué coincide.
    principal && progreso.completo
      ? vacanteDelCandidato(request, env, acceso, principal.id)
      : undefined,
    busqueda.porId(mensajes.map((p) => p.vacanteId)),
  ]);
  const resumen = (
    v: (typeof recomendadas.vacantes)[number],
  ): ResumenParaTi & { guardada: boolean } => ({
    id: v.id,
    titulo: v.titulo,
    empresaNombre: v.empresaNombre,
    municipio: v.municipio,
    sueldoMin: v.sueldoMin,
    sueldoMax: v.sueldoMax,
    turno: v.turno,
    // Con el CV a medias el porcentaje todavía no dice nada.
    porcentaje: progreso.completo ? v.porcentaje : null,
    logoUrl: urlDeLogo(v.id, v.empresaTieneLogo),
    guardada: guardadas.includes(v.id),
  });
  return data(
    {
      nombre: cv.nombre,
      tieneFoto: cv.tieneFoto,
      progreso,
      principal: principal
        ? {
            vacante: resumen(principal),
            coincideEn: enQueCoincides(conRazones?.vacante?.coincidencia?.razones ?? []),
          }
        : null,
      siguientes: siguientes.map(resumen),
      total: recomendadas.total,
      sinRecomendadas: conteo.paraTi === 0,
      hayOtras: conteo.publicadas > conteo.paraTi,
      atajos: atajosDeBusqueda(cv, conteo),
      guardadas: guardadas.length,
      invitacion: invitaciones[0] ? aResumenInvitacion(invitaciones[0]) : null,
      invitaciones: invitaciones.length,
      mensajes: mensajes.flatMap((p) =>
        p.mensaje
          ? [
              {
                postulacionId: p.id,
                fecha: p.mensaje.fecha,
                nota: p.mensaje.nota,
                empresaNombre: p.empresaNombre,
                logoUrl: urlDeLogo(
                  p.vacanteId,
                  conMensaje.get(p.vacanteId)?.empresaTieneLogo ?? false,
                ),
              },
            ]
          : [],
      ),
    },
    { headers: acceso.encabezados },
  );
}

type Mensaje = Route.ComponentProps["loaderData"]["mensajes"][number];

/** Lo más urgente de la pantalla: una empresa le escribió. Se lee sin tener que abrirlo. */
function AvisoMensaje({ m }: { m: Mensaje }) {
  return (
    <Link
      to={`/candidato/postulaciones/${m.postulacionId}`}
      className="presionable flex items-center gap-3 rounded-tarjeta bg-orange-200 p-4 text-navy"
    >
      <LogoEmpresa empresa={m.empresaNombre} logoUrl={m.logoUrl} />
      <span className="min-w-0 flex-1">
        <span className="block leading-snug font-semibold">{m.empresaNombre} te escribió</span>
        <span className="line-clamp-2 text-sm">{m.nota}</span>
      </span>
    </Link>
  );
}

const enlaceTodas = unir(clasesBoton("contorno", true), "presionable");
const OTRAS = "/candidato/vacantes?otras=1";

export default function InicioCandidato({ loaderData }: Route.ComponentProps) {
  const { nombre, tieneFoto, progreso, principal, siguientes, total } = loaderData;
  const { sinRecomendadas, hayOtras, atajos, guardadas, mensajes } = loaderData;
  const { invitacion, invitaciones } = loaderData;
  const primerNombre = nombre?.split(" ")[0] ?? null;
  const saludo = primerNombre ? `Hola, ${primerNombre}.` : "Hola.";
  const siguiente = PASOS.find((p) => p.clave === progreso.siguiente) ?? PASOS[0];
  const nuevos = useMensajesNuevos(mensajes);
  const aviso = mensajes.find((m) => nuevos.has(m.postulacionId));

  if (progreso.porcentaje === 0) {
    return (
      <MarcoCandidato pestana="inicio">
        <CarruselBienvenida primerNombre={primerNombre ?? undefined} />
      </MarcoCandidato>
    );
  }

  if (!progreso.completo) {
    const deMuestra = [principal?.vacante, ...siguientes]
      .filter((v) => v !== undefined)
      .slice(0, 3);
    return (
      <MarcoCandidato
        pestana="inicio"
        amplio
        cabecera={
          <CabeceraInicio
            titulo={saludo}
            detalle={`Tu CV va en ${progreso.porcentaje}%.`}
            nombre={primerNombre}
            tieneFoto={tieneFoto}
          >
            <div className="flex flex-col gap-4 rounded-tarjeta bg-paper-2 p-5 text-navy">
              <div>
                <h2 className="text-xl font-semibold">
                  Te falta: {siguiente?.titulo.toLowerCase()}
                </h2>
                <p className="text-ink-soft">Con tu CV completo te postulas en un clic.</p>
              </div>
              <Link
                to={siguiente?.ruta ?? "/candidato/cv/datos"}
                className={unir(clasesBoton("principal", true), "presionable")}
              >
                Continuar mi CV
              </Link>
            </div>
          </CabeceraInicio>
        }
      >
        {invitacion && <AvisoInvitacion i={invitacion} cuantas={invitaciones} />}
        {deMuestra.length > 0 && (
          <section className="flex flex-col gap-3" aria-labelledby="de-tu-sector">
            <h2 id="de-tu-sector" className="text-xl font-semibold text-navy">
              Vacantes de tu sector
            </h2>
            <ul className="grid gap-3 lg:grid-cols-2">
              {deMuestra.map((v) => (
                <li key={v.id}>
                  <TarjetaParaTi v={v} guardada={v.guardada} />
                </li>
              ))}
            </ul>
          </section>
        )}
        <InvitacionInstalar modo="siempre" />
      </MarcoCandidato>
    );
  }

  return (
    <MarcoCandidato
      pestana="inicio"
      amplio
      cabecera={
        <CabeceraInicio
          titulo={saludo}
          detalle={
            total === 0
              ? "Busca tu próximo trabajo."
              : total === 1
                ? "1 vacante para ti."
                : `${total} vacantes para ti.`
          }
          nombre={primerNombre}
          tieneFoto={tieneFoto}
        >
          <BuscadorInicio atajos={atajos} guardadas={guardadas} />
        </CabeceraInicio>
      }
    >
      {aviso && <AvisoMensaje m={aviso} />}
      {invitacion && <AvisoInvitacion i={invitacion} cuantas={invitaciones} />}

      {principal ? (
        <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[5fr_7fr] lg:items-start lg:gap-10">
          <section className="flex flex-col gap-3 lg:sticky lg:top-8" aria-labelledby="principal">
            <h2 id="principal" className="text-xl font-semibold text-navy">
              La que más va contigo
            </h2>
            <TarjetaPrincipal
              v={principal.vacante}
              guardada={principal.vacante.guardada}
              coincideEn={principal.coincideEn}
            />
          </section>
          {siguientes.length > 0 && (
            <section className="flex flex-col gap-3" aria-labelledby="siguientes">
              <h2 id="siguientes" className="text-xl font-semibold text-navy">
                Más para ti
              </h2>
              <ul className="flex flex-col gap-3">
                {siguientes.map((v) => (
                  <li key={v.id}>
                    <TarjetaParaTi v={v} guardada={v.guardada} />
                  </li>
                ))}
              </ul>
              <Link to="/candidato/vacantes" className={enlaceTodas}>
                Ver vacantes para ti
              </Link>
            </section>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <ZorroDice>
            {sinRecomendadas && hayOtras
              ? SIN_VACANTES_PARA_TI
              : "Por ahora no tengo vacantes nuevas para ti. En cuanto salga una, te aviso por correo."}
          </ZorroDice>
          {hayOtras && (
            <Link to={OTRAS} className={unir(clasesBoton("principal", true), "presionable")}>
              Ver otras vacantes
            </Link>
          )}
        </div>
      )}

      {principal && hayOtras && (
        <Link
          to={OTRAS}
          className="inline-flex min-h-11 items-center self-center font-semibold text-sky-600 hover:underline"
        >
          Ver otras vacantes
        </Link>
      )}

      {/* RF-91: siempre disponible aquí mientras no esté instalada, aunque antes dijera "Ahora no". */}
      <InvitacionInstalar modo="siempre" />
    </MarcoCandidato>
  );
}
