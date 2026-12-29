import { clasesBoton, unir } from "@inarimex/ui";
import { data, Link } from "react-router";
import {
  atajosDeBusqueda,
  calcularProgreso,
  pasoDelProceso,
} from "../../../server/dominios/candidato";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { PASOS } from "../../features/cv/textos";
import { AvisoEncuesta } from "../../features/postulaciones/Encuesta";
import { cuandoEs } from "../../features/postulaciones/entrevista-textos";
import { AvisoInvitacion, aResumenInvitacion } from "../../features/postulaciones/Invitaciones";
import { CabeceraInicio } from "../../features/recorrido/CabeceraInicio";
import { CarruselBienvenida } from "../../features/recorrido/CarruselBienvenida";
import { EnlacesDeCuenta } from "../../features/recorrido/EnlacesDeCuenta";
import { InvitacionInstalar } from "../../features/recorrido/InvitacionInstalar";
import { SiguesBuscando } from "../../features/recorrido/SiguesBuscando";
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
  encuestaDelCandidato,
  entrarComoCandidato,
  entrevistasDelCandidato,
  guardadasDelCandidato,
  invitacionesDelCandidato,
  mensajesDelCandidato,
  privacidadDelCandidato,
  vacanteDelCandidato,
} from "./acceso.server";

// Inicio del candidato (Parte A, D-036). Enseña solo lo que sirve para decidir qué sigue:
// - Primera vez (CV en 0%): carrusel de bienvenida con el zorro; al final, "Empezar mi CV".
// - CV a medias: lo que le falta, con un solo botón para seguir, y abajo vacantes de su sector.
// - Si llevaba mucho sin entrar, arriba le pregunta si sigue buscando (D-048).
// - CV listo: buscar, la entrevista por confirmar (RF-43), el mensaje sin leer, la encuesta después de la
//   entrevista (RF-101) o la invitación si hay (RF-116), la vacante que más le queda y unas cuantas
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
  const [conteo, recomendadas, guardadas, postulaciones, invitaciones, pregunta, encuestas] =
    await Promise.all([
      busqueda.resumen(),
      busqueda.paraInicio(cv),
      guardadasDelCandidato(env, acceso).ids(),
      progreso.completo ? mensajesDelCandidato(env, acceso).conMensajes() : [],
      invitacionesDelCandidato(env, acceso).vigentes(),
      privacidadDelCandidato(env, acceso).pregunta(),
      encuestaDelCandidato(env, acceso).pendientes(),
    ]);
  const [principal, ...siguientes] = recomendadas.vacantes;
  const enProceso = postulaciones.filter((p) => pasoDelProceso(p.estado) < 3);
  const conNuevo = enProceso.find((p) => p.mensaje?.nuevo);
  const [conRazones, porConfirmar] = await Promise.all([
    // De la principal se dice en qué coincide.
    principal && progreso.completo
      ? vacanteDelCandidato(request, env, acceso, principal.id)
      : undefined,
    entrevistasDelCandidato(env, acceso).porConfirmar(
      enProceso.filter((p) => p.estado === "entrevista").map((p) => p.id),
    ),
  ]);
  const conEntrevista = postulaciones.find((p) => p.id === porConfirmar?.postulacionId);
  const logos = await busqueda.porId(
    [conNuevo, conEntrevista].flatMap((p) => (p ? [p.vacanteId] : [])),
  );
  const empresaDe = (p: (typeof postulaciones)[number]) => ({
    postulacionId: p.id,
    empresaNombre: p.empresaNombre,
    logoUrl: urlDeLogo(p.vacanteId, logos.get(p.vacanteId)?.empresaTieneLogo ?? false),
  });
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
      pregunta,
      encuesta: encuestas[0]
        ? {
            postulacionId: encuestas[0].postulacionId,
            empresa: encuestas[0].empresaNombre,
            cual: encuestas[0].cual,
          }
        : null,
      entrevista:
        porConfirmar && conEntrevista
          ? { ...empresaDe(conEntrevista), iniciaEn: porConfirmar.iniciaEn }
          : null,
      mensaje: conNuevo?.mensaje ? { ...empresaDe(conNuevo), nota: conNuevo.mensaje.nota } : null,
    },
    { headers: acceso.encabezados },
  );
}

/** Lo más urgente de la pantalla: una entrevista por confirmar o un mensaje sin leer. */
function AvisoDeEmpresa({
  de,
  titulo,
  children,
}: {
  de: { postulacionId: string; empresaNombre: string; logoUrl: string | null };
  titulo: string;
  children: string;
}) {
  return (
    <Link
      to={`/candidato/postulaciones/${de.postulacionId}`}
      className="presionable flex items-center gap-3 rounded-tarjeta bg-orange-200 p-4 text-navy"
    >
      <LogoEmpresa empresa={de.empresaNombre} logoUrl={de.logoUrl} />
      <span className="min-w-0 flex-1">
        <span className="block leading-snug font-semibold">{titulo}</span>
        <span className="line-clamp-2 text-sm">{children}</span>
      </span>
    </Link>
  );
}

const enlaceTodas = unir(clasesBoton("contorno", true), "presionable");
const OTRAS = "/candidato/vacantes?otras=1";

export default function InicioCandidato({ loaderData }: Route.ComponentProps) {
  const { nombre, tieneFoto, progreso, principal, siguientes, total } = loaderData;
  const { sinRecomendadas, hayOtras, atajos, guardadas, entrevista, mensaje } = loaderData;
  const { invitacion, invitaciones, pregunta, encuesta } = loaderData;
  const primerNombre = nombre?.split(" ")[0] ?? null;
  const saludo = primerNombre ? `Hola, ${primerNombre}.` : "Hola.";
  const siguiente = PASOS.find((p) => p.clave === progreso.siguiente) ?? PASOS[0];

  if (progreso.porcentaje === 0) {
    return (
      <MarcoCandidato pestana="inicio">
        <CarruselBienvenida primerNombre={primerNombre ?? undefined} />
        <EnlacesDeCuenta />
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
        {pregunta && <SiguesBuscando pregunta={pregunta} />}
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
        <EnlacesDeCuenta />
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
      {pregunta && <SiguesBuscando pregunta={pregunta} />}
      {entrevista && (
        <AvisoDeEmpresa
          de={entrevista}
          titulo={`Confirma tu entrevista con ${entrevista.empresaNombre}`}
        >
          {cuandoEs(entrevista.iniciaEn)}
        </AvisoDeEmpresa>
      )}
      {mensaje && (
        <AvisoDeEmpresa de={mensaje} titulo={`${mensaje.empresaNombre} te escribió`}>
          {mensaje.nota}
        </AvisoDeEmpresa>
      )}
      {encuesta && <AvisoEncuesta {...encuesta} />}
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
      <EnlacesDeCuenta />
    </MarcoCandidato>
  );
}
