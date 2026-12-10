import { clasesBoton, Tarjeta } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { z } from "zod";
import { sePuedeRetirar } from "../../../server/dominios/candidato";
import { NoEncontrado, verificarOrigen } from "../../../server/nucleo";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { NOMBRE_TURNO } from "../../features/cv/textos";
import {
  ESTADO_PARA_TI,
  EstadoChip,
  LineaDeTiempo,
} from "../../features/postulaciones/Postulaciones";
import { EsperaColita } from "../../features/recorrido/Esperas";
import { ZorroDice } from "../../features/recorrido/Zorro";
import { rangoDeSueldo } from "../../features/vacantes/textos";
import type { Route } from "./+types/postulacion";
import {
  encabezadosPrivados,
  entrarComoCandidato,
  errorConEncabezados,
  postulacionesDelCandidato,
} from "./acceso.server";

// RF-36 · Una postulación: en qué va, su línea de tiempo y retirarla (RN-17).
// PENDIENTE: entrevista agendada (confirmar u otro horario) y aviso por correo de cada cambio (C).

const idValido = z.uuid();

export function meta({ loaderData }: Route.MetaArgs) {
  return [{ title: `${loaderData?.postulacion?.titulo ?? "Postulación"} · InariMex` }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, params, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  const servicio = postulacionesDelCandidato(env, acceso);
  const p = idValido.safeParse(params.id).success
    ? await servicio.detalle(params.id).catch((error) => {
        if (error instanceof NoEncontrado) return null;
        throw error;
      })
    : null;
  // Ajena o inexistente: el mismo aviso, con 404 y sin decir cuál de las dos.
  if (!p)
    return data({ nueva: false, postulacion: null }, { status: 404, headers: acceso.encabezados });
  return data(
    {
      nueva: new URL(request.url).searchParams.get("nueva") === "1",
      postulacion: {
        id: p.id,
        vacanteId: p.vacanteId,
        estado: p.estado,
        titulo: p.titulo,
        empresaNombre: p.empresaNombre,
        municipio: p.municipio,
        sueldo: rangoDeSueldo(p.sueldoMin, p.sueldoMax),
        turno: p.turno ? NOMBRE_TURNO[p.turno] : null,
        vacanteAbierta: p.vacanteAbierta,
        sePuedeRetirar: sePuedeRetirar(p.estado),
        historial: p.historial.map((e) => ({
          estado: e.estado,
          nota: e.nota,
          porEmpresa: e.porEmpresa,
          fecha: e.fecha,
        })),
      },
    },
    { headers: acceso.encabezados },
  );
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoCandidato(request, env);
    encabezados = acceso.encabezados;
    if (!idValido.safeParse(params.id).success) throw new NoEncontrado();
    const hecho = await postulacionesDelCandidato(env, acceso).retirar(params.id);
    if (!hecho) {
      return data({ yaNoSePuede: true }, { status: 409, headers: encabezados });
    }
    return redirect(`/candidato/postulaciones/${params.id}`, { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function Postulacion({ loaderData, actionData }: Route.ComponentProps) {
  const { nueva, postulacion: p } = loaderData;
  const enviando = useNavigation().state === "submitting";
  const yaNoSePuede = Boolean(actionData && "yaNoSePuede" in actionData);
  if (!p) {
    return (
      <MarcoCandidato pestana="postulaciones">
        <ZorroDice>No encontré esa postulación. Aquí están todas las tuyas.</ZorroDice>
        <Link
          to="/candidato/postulaciones"
          className="self-start font-semibold text-sky-600 hover:underline"
        >
          Ver mis postulaciones
        </Link>
      </MarcoCandidato>
    );
  }
  return (
    <MarcoCandidato pestana="postulaciones">
      <Link to="/candidato/postulaciones" className="self-start text-sky-600 hover:underline">
        ← Mis postulaciones
      </Link>

      {nueva && (
        <ZorroDice>¡Listo! Ya te postulaste. Aquí vas a ver en qué va tu proceso.</ZorroDice>
      )}

      <header className="flex flex-col gap-2">
        <EstadoChip estado={p.estado} />
        <h1 className="text-2xl font-semibold text-navy">{p.titulo}</h1>
        <p className="text-ink-soft">
          {[p.empresaNombre, p.municipio].filter(Boolean).join(" · ")}
        </p>
        <p className="text-ink-soft">{[p.sueldo, p.turno].filter(Boolean).join(" · ")}</p>
      </header>

      {p.estado === "descartado" && (
        <div className="flex flex-col gap-4">
          <ZorroDice>{ESTADO_PARA_TI.descartado.texto}</ZorroDice>
          <Link to="/candidato/vacantes" className={clasesBoton("principal", true)}>
            Ver vacantes para ti
          </Link>
        </div>
      )}

      <Tarjeta className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-navy">Tu proceso</h2>
        <LineaDeTiempo pasos={p.historial} />
      </Tarjeta>

      {p.vacanteAbierta && (
        <Link
          to={`/candidato/vacantes/${p.vacanteId}`}
          className="self-start font-semibold text-sky-600 hover:underline"
        >
          Ver la vacante
        </Link>
      )}

      {yaNoSePuede && (
        <ZorroDice>Tu postulación ya terminó, así que ya no se puede retirar.</ZorroDice>
      )}

      {p.sePuedeRetirar && (
        <details className="rounded-tarjeta border border-mist bg-paper-2 open:pb-4 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 font-semibold text-sky-600">
            Retirar mi postulación
          </summary>
          <Form method="post" className="flex flex-col gap-3 px-4">
            <p className="text-ink-soft">
              Si la retiras, la empresa ya no te va a considerar para este puesto y no podrás volver
              a postularte a esta vacante.
            </p>
            <button type="submit" className={clasesBoton("secundario", true)} disabled={enviando}>
              Sí, retirarla
            </button>
            {enviando && <EsperaColita texto="Retirando tu postulación…" />}
          </Form>
        </details>
      )}
    </MarcoCandidato>
  );
}
