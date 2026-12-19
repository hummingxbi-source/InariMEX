import { Aviso, clasesBoton } from "@inarimex/ui";
import { data, Link } from "react-router";
import {
  diasRestantes,
  estadoVisible,
  semaforo,
  servicioDeEquipo,
  servicioDeVacantes,
} from "../../../server/dominios/empresa";
import { EstadoEmpresa } from "../../features/registro-empresa/EstadoEmpresa";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NotaZorro } from "../../features/vacantes/NotaZorro";
import { type ResumenVacante, TarjetaVacante } from "../../features/vacantes/TarjetaVacante";
import type { Route } from "./+types/inicio";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorDeCarga,
} from "./acceso.server";

// Inicio de la empresa (Parte B): sus vacantes agrupadas, con el semáforo de vigencia (RF-21).
// Sin empresa registrada, manda al primer ingreso (/empresa/empezar).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Mis vacantes · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  const parametros = new URL(request.url).searchParams;
  try {
    const ahora = new Date();
    const vacantes = await servicioDeVacantes(acceso.sesion, env).listarMias(acceso.usuario.id);
    // Solo lo que la tarjeta necesita: el renglón completo no llega al navegador.
    const resumen: ResumenVacante[] = vacantes.map((v) => ({
      id: v.id,
      titulo: v.titulo,
      estado: estadoVisible(v, ahora),
      semaforo: semaforo(v, ahora),
      dias: diasRestantes(v, ahora),
      municipio: v.municipio,
      turno: v.turno,
      sueldoMin: v.sueldoMin,
      sueldoMax: v.sueldoMax,
    }));
    return data(
      {
        empresa: empresa.nombreComercial,
        estado: empresa.estadoVerificacion,
        esDueno: empresa.rol === "dueno",
        pidenEntrar: await servicioDeEquipo(acceso.sesion, env).solicitudesPendientes(empresa),
        avanceGuardado: parametros.get("avance") === "guardado",
        perfilGuardado: parametros.get("perfil") === "guardado",
        activas: resumen.filter((v) => ["publicada", "en_revision", "pausada"].includes(v.estado)),
        borradores: resumen.filter((v) => v.estado === "borrador"),
        cerradas: resumen.filter((v) => v.estado === "cerrada" || v.estado === "vencida"),
      },
      { headers: acceso.encabezados },
    );
  } catch (error) {
    errorDeCarga(error, acceso.encabezados);
  }
}

function Grupo({ titulo, vacantes }: { titulo: string; vacantes: ResumenVacante[] }) {
  if (vacantes.length === 0) return null;
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold tracking-wide text-ink-muted uppercase">
        {titulo} <span className="tabular-nums">({vacantes.length})</span>
      </h2>
      <ul className="flex flex-col gap-3">
        {vacantes.map((v) => (
          <li key={v.id}>
            <TarjetaVacante v={v} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function InicioEmpresa({ loaderData }: Route.ComponentProps) {
  const { activas, borradores, cerradas, estado, esDueno, perfilGuardado, avanceGuardado } =
    loaderData;
  // Un solo botón naranja: mientras falte verificar, es ese; luego, el de las vacantes.
  const faltaVerificar = esDueno && estado !== "verificada" && estado !== "en_revision";
  const sinVacantes = activas.length + borradores.length + cerradas.length === 0;
  return (
    <MarcoEmpresa empresa={loaderData.empresa}>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">Mis vacantes</h1>
        <p className="text-ink-soft">{loaderData.empresa}</p>
      </header>

      {avanceGuardado && (
        <p className="text-sm text-ink-muted">Guardé tu avance. Sigue cuando quieras.</p>
      )}
      {perfilGuardado && <p className="text-sm text-ink-muted">Guardé los cambios de tu perfil.</p>}

      {loaderData.pidenEntrar > 0 && (
        <Aviso tono="atencion" titulo="Alguien pide entrar a tu empresa">
          <Link to="/empresa/equipo" className="font-semibold underline">
            Revisar {loaderData.pidenEntrar === 1 ? "la solicitud" : "las solicitudes"}
          </Link>
        </Aviso>
      )}

      <EstadoEmpresa estado={estado} esDueno={esDueno} />

      <Link
        to="/empresa/vacantes/nueva"
        className={clasesBoton(faltaVerificar ? "contorno" : "principal", true)}
      >
        {estado === "verificada" ? "Publicar vacante" : "Preparar una vacante"}
      </Link>

      {sinVacantes && (
        <NotaZorro>
          Aún no publicas vacantes. Cuando publiques la primera, aquí verás cuántos días le quedan.
        </NotaZorro>
      )}

      <Grupo titulo="Activas" vacantes={activas} />
      <Grupo titulo="Borradores" vacantes={borradores} />
      {cerradas.length > 0 && (
        <details className="group flex flex-col gap-3">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold tracking-wide text-ink-muted uppercase">
            Cerradas y vencidas <span className="ml-1 tabular-nums">({cerradas.length})</span>
          </summary>
          <ul className="mt-3 flex flex-col gap-3">
            {cerradas.map((v) => (
              <li key={v.id}>
                <TarjetaVacante v={v} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </MarcoEmpresa>
  );
}
