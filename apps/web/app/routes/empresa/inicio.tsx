import { Aviso, clasesBoton, unir } from "@inarimex/ui";
import { data, Link } from "react-router";
import {
  describirTasaDeRespuesta,
  servicioDeEquipo,
  servicioDeEstadisticas,
  servicioDeVacantes,
  servicioDeVerificacion,
} from "../../../server/dominios/empresa";
import { ParaEmpezar, type PasoInicial } from "../../features/panel-empresa/ParaEmpezar";
import { TarjetaPendiente } from "../../features/panel-empresa/TarjetaPendiente";
import { AvisoRevision } from "../../features/registro-empresa/AvisoRevision";
import { EstadoEmpresa } from "../../features/registro-empresa/EstadoEmpresa";
import { IconoEquipo } from "../../features/vacantes/iconos";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NotaZorro } from "../../features/vacantes/NotaZorro";
import { TarjetaVacante } from "../../features/vacantes/TarjetaVacante";
import type { Route } from "./+types/inicio";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorDeCarga,
} from "./acceso.server";
import { RUTA_PENDIENTE } from "./documentos.server";
import { resumirVacantes } from "./vacantes.server";

// Inicio de la empresa (D-076): primero lo que pide atención y qué sigue; después las vacantes
// activas. La lista completa de vacantes vive en /empresa/vacantes.
// Sin empresa registrada, manda al primer ingreso (/empresa/empezar).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Inicio · InariMex" }];
}

export const headers = encabezadosPrivados;

/** Cuántas activas se ven en el inicio; las demás, en Vacantes. */
const EN_INICIO = 4;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  const parametros = new URL(request.url).searchParams;
  try {
    const vacantes = await servicioDeVacantes(acceso.sesion, env).listarMias(acceso.usuario.id);
    const { activas, borradores } = resumirVacantes(vacantes);
    const esDueno = empresa.rol === "dueno";

    // Qué tan seguido responde la empresa (EMPRESA-CIERRE 4.5). Solo si ya está verificada y tiene
    // suficientes postulaciones para que el porcentaje signifique algo.
    let tasa: { frase: string; respondeMayoria: boolean } | null = null;
    if (empresa.estadoVerificacion === "verificada") {
      const t = await servicioDeEstadisticas(acceso.sesion, env).tasaDeRespuesta();
      if (t) {
        const d = describirTasaDeRespuesta(t);
        if (d.suficiente) tasa = { frase: d.frase, respondeMayoria: d.respondeMayoria };
      }
    }

    // Lo que le falta a una empresa que todavía se registra (solo lo ve el dueño).
    let pasos: PasoInicial[] | null = null;
    let motivo: string | null = null;
    if (esDueno && empresa.estadoVerificacion !== "verificada") {
      const e = await servicioDeVerificacion(acceso.sesion, env).expediente(acceso.usuario.id);
      motivo = e.motivo;
      if (e.editable) {
        const verificacion = e.faltan.find((f) => f !== "domicilio");
        pasos = [
          { clave: "cuenta", titulo: "Crea tu cuenta", texto: "", hecho: true, ruta: "/empresa" },
          {
            clave: "empresa",
            titulo: "Datos de tu empresa",
            texto: "",
            hecho: true,
            ruta: "/empresa/perfil",
          },
          {
            clave: "domicilio",
            titulo: "Dónde contratas",
            texto: "El domicilio de tu sucursal y su lugar en el mapa.",
            hecho: !e.faltan.includes("domicilio"),
            ruta: RUTA_PENDIENTE.domicilio,
          },
          {
            clave: "verificacion",
            titulo: "Verifica tu empresa",
            texto: "Tu constancia de situación fiscal y tus datos de contacto.",
            hecho: !verificacion,
            ruta: verificacion ? RUTA_PENDIENTE[verificacion] : "/empresa/verificacion",
          },
          {
            clave: "enviar",
            titulo: "Envía a revisión",
            texto: "Revisamos tu empresa en 1 día hábil.",
            hecho: false,
            ruta: "/empresa/verificacion/revisar",
          },
          {
            clave: "vacante",
            titulo: "Prepara tu primera vacante",
            texto: "La publicas en cuanto te verifiquemos.",
            hecho: vacantes.length > 0,
            ruta: "/empresa/vacantes/nueva",
          },
        ];
      }
    }

    return data(
      {
        empresa: empresa.nombreComercial,
        estado: empresa.estadoVerificacion,
        esDueno,
        pasos,
        motivo,
        tasa,
        pidenEntrar: await servicioDeEquipo(acceso.sesion, env).solicitudesPendientes(empresa),
        avanceGuardado: parametros.get("avance") === "guardado",
        activas: activas.slice(0, EN_INICIO),
        masActivas: Math.max(0, activas.length - EN_INICIO),
        borradores: borradores.length,
        sinVacantes: vacantes.length === 0,
      },
      { headers: acceso.encabezados },
    );
  } catch (error) {
    errorDeCarga(error, acceso.encabezados);
  }
}

export default function InicioEmpresa({ loaderData: d }: Route.ComponentProps) {
  const verificada = d.estado === "verificada";
  // Un solo botón naranja: mientras haya pasos o algo que resolver de la verificación, es ese;
  // si no, el de vacantes.
  const otroPrincipal =
    Boolean(d.pasos) ||
    (d.esDueno && ["sin_datos", "correccion_pedida", "rechazada"].includes(d.estado));
  return (
    <MarcoEmpresa
      titulo="Inicio"
      ancho="amplio"
      accion={
        <Link
          to="/empresa/vacantes/nueva"
          className={clasesBoton(otroPrincipal ? "contorno" : "principal")}
        >
          {verificada ? "Publicar vacante" : "Preparar una vacante"}
        </Link>
      }
    >
      {d.avanceGuardado && (
        <p className="text-ink-soft" role="status">
          Guardé tu avance. Sigue cuando quieras.
        </p>
      )}

      {d.pidenEntrar > 0 && (
        <TarjetaPendiente
          Icono={IconoEquipo}
          titulo={
            d.pidenEntrar === 1
              ? "Alguien pide entrar a tu empresa"
              : `${d.pidenEntrar} personas piden entrar a tu empresa`
          }
          accion={
            <Link to="/empresa/equipo" className={clasesBoton("contorno")}>
              {d.pidenEntrar === 1 ? "Revisar solicitud" : "Revisar solicitudes"}
            </Link>
          }
        >
          Antes de darle acceso, confirma que trabaja contigo: verá a tus postulantes.
        </TarjetaPendiente>
      )}

      {d.pasos ? (
        <>
          <AvisoRevision estado={d.estado} motivo={d.motivo} />
          <ParaEmpezar pasos={d.pasos} />
        </>
      ) : (
        <EstadoEmpresa estado={d.estado} esDueno={d.esDueno} />
      )}

      {d.tasa && (
        <Aviso
          tono={d.tasa.respondeMayoria ? "exito" : "info"}
          titulo="Qué tan rápido respondes"
        >
          {d.tasa.frase}
        </Aviso>
      )}

      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-semibold text-navy">Vacantes activas</h2>
          {!d.sinVacantes && (
            <Link
              to="/empresa/vacantes"
              className="inline-flex min-h-11 items-center font-medium text-sky-600 underline-offset-4 hover:underline"
            >
              Ver todas
              {d.borradores > 0 && (
                <span className="ml-1 text-ink-muted tabular-nums">
                  ({d.borradores} {d.borradores === 1 ? "borrador" : "borradores"})
                </span>
              )}
            </Link>
          )}
        </div>
        {d.activas.length > 0 ? (
          <ul className={unir("grid gap-3", d.activas.length > 1 && "lg:grid-cols-2")}>
            {d.activas.map((v) => (
              <li key={v.id}>
                <TarjetaVacante v={v} />
              </li>
            ))}
          </ul>
        ) : (
          <NotaZorro>
            {d.sinVacantes
              ? "Aún no publicas vacantes. Cuando publiques la primera, aquí verás cuántos días le quedan."
              : "No tienes vacantes activas ahora. Tus borradores están en Vacantes."}
          </NotaZorro>
        )}
        {d.masActivas > 0 && (
          <p className="text-sm text-ink-muted">
            Y {d.masActivas} más en{" "}
            <Link to="/empresa/vacantes" className="text-sky-600 underline underline-offset-4">
              Vacantes
            </Link>
            .
          </p>
        )}
      </section>
    </MarcoEmpresa>
  );
}
