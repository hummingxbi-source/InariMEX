import { esquemaPreferenciasAvisos } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, clasesBoton, Tarjeta } from "@inarimex/ui";
import { data, Form, Link, useNavigation } from "react-router";
import {
  servicioDeHeadhunting,
  servicioDeModeracion,
  servicioDePreferencias,
  servicioDeReportes,
  servicioDeVerificaciones,
} from "../../../server/dominios/plataforma";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { MarcoAdmin } from "../../features/admin/MarcoAdmin";
import {
  type EstadoSeguridad,
  espera,
  NOMBRE_ESTADO,
  NOMBRE_REVISION,
  NOMBRE_SEGURIDAD,
  pasoElPlazo,
} from "../../features/admin/textos";
import type { Route } from "./+types/inicio";
import {
  encabezadosPrivados,
  entrarComoAdmin,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

// Lo que espera una decisión: reportes, empresas, vacantes y cambios. Los reportes de peligro van
// arriba; lo demás, del más antiguo al más nuevo.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Por revisar · InariMex" }, { name: "robots", content: "noindex" }];
}

export const headers = encabezadosPrivados;

const HECHO: Record<string, string> = {
  aprobada: "Listo, ya lo aprobé y le avisé a la empresa.",
  rechazada: "Guardé tu decisión y le mandé el motivo a la empresa.",
};

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarComoAdmin(request, env);
  try {
    const servicio = servicioDeVerificaciones(sesion, env);
    const busqueda = new URL(request.url).searchParams;
    const buscado = busqueda.get("buscar");
    const [cola, moderacion, reportes, headhunting, encontradas, preferencias] = await Promise.all([
      servicio.cola(),
      servicioDeModeracion(sesion, env).cola(),
      servicioDeReportes(sesion, env).cola(),
      servicioDeHeadhunting(sesion, env).cola(),
      servicio.buscar(buscado),
      servicioDePreferencias(sesion, env).mias(),
    ]);
    return data(
      {
        ...cola,
        porRevisar: [
          ...cola.porRevisar.map((e) => ({
            ...e,
            ruta: `/admin/empresas/${e.empresaId}?revisar=${e.id}`,
          })),
          ...moderacion.map((m) => ({ ...m, ruta: `/admin/revisiones/${m.tipo}/${m.id}` })),
          ...headhunting.map((h) => ({ ...h, ruta: `/admin/headhunting/${h.id}` })),
          ...reportes.map((r) => ({
            ...r,
            tipo:
              r.tipo === "respuesta"
                ? ("respuesta_reporte" as const)
                : (`reporte_${r.nivel}` as const),
            ruta: `/admin/reportes/${r.id}`,
          })),
        ].sort(
          (a, b) =>
            Number(b.tipo === "reporte_peligro") - Number(a.tipo === "reporte_peligro") ||
            Date.parse(a.desde) - Date.parse(b.desde),
        ),
        hecho: HECHO[busqueda.get("hecho") ?? ""] ?? null,
        buscado: buscado ?? "",
        encontradas,
        conCorreo: preferencias.every((p) => p.frecuencia !== "nunca"),
        ahora: Date.now(),
      },
      { headers: encabezados },
    );
  } catch (error) {
    return errorDeCarga(error);
  }
}

/** Prender o apagar el correo de pendientes (NT-46). */
export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoAdmin(request, env);
    encabezados = acceso.encabezados;
    const elegidas = validar(
      esquemaPreferenciasAvisos,
      datosDeFormulario(await request.formData()),
    );
    await servicioDePreferencias(acceso.sesion, env).guardar(elegidas);
    return data({ error: null }, { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

type Encontrada = {
  id: string;
  nombre: string;
  municipio: string;
  estado: keyof typeof NOMBRE_ESTADO;
  seguridad: EstadoSeguridad;
};

function Empresas({ lista }: { lista: Encontrada[] }) {
  return (
    <ul className="flex flex-col divide-y divide-mist">
      {lista.map((e) => (
        <li key={e.id} className="py-2">
          <Link
            to={`/admin/empresas/${e.id}`}
            className="inline-flex min-h-11 items-center font-medium break-words text-sky-600 underline underline-offset-4"
          >
            {e.nombre}
          </Link>
          <p className="text-sm text-ink-soft">
            {[
              e.municipio,
              NOMBRE_ESTADO[e.estado],
              e.seguridad !== "normal" && NOMBRE_SEGURIDAD[e.seguridad],
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </li>
      ))}
    </ul>
  );
}

export default function ColaDeVerificacion({ loaderData, actionData }: Route.ComponentProps) {
  const { hecho, porRevisar, porBorrar, en69b, detenidas, buscado, encontradas, conCorreo, ahora } =
    loaderData;
  const navegacion = useNavigation();
  const buscando = navegacion.location?.search.includes("buscar=") ?? false;
  return (
    <MarcoAdmin
      titulo="Por revisar"
      detalle="A las empresas les prometimos respuesta en hasta 1 día hábil. Arriba están los reportes de peligro y lo que lleva más tiempo esperando."
    >
      {hecho && !actionData && <Aviso tono="exito">{hecho}</Aviso>}
      {porBorrar.length > 0 && (
        <Aviso tono="error">
          <p>Quedaron documentos personales sin borrar. Ábrela y bórralos:</p>
          <ul className="mt-1">
            {porBorrar.map((e) => (
              <li key={e.id}>
                <Link
                  to={`/admin/empresas/${e.id}`}
                  className="inline-flex min-h-11 items-center underline underline-offset-4"
                >
                  {e.nombre}
                </Link>
              </li>
            ))}
          </ul>
        </Aviso>
      )}
      {en69b.length > 0 && (
        <Aviso tono="error">
          <p>Estas empresas verificadas aparecieron en la lista 69-B del SAT:</p>
          <ul className="mt-1">
            {en69b.map((e) => (
              <li key={`${e.empresaId}-${e.rfc}`}>
                <Link
                  to={`/admin/empresas/${e.empresaId}`}
                  className="inline-flex min-h-11 items-center underline underline-offset-4"
                >
                  {e.empresa}
                </Link>
                {` · ${e.rfc} · ${e.situacion}`}
              </li>
            ))}
          </ul>
        </Aviso>
      )}
      {porRevisar.length === 0 ? (
        <Tarjeta>
          <p className="text-lg text-navy">No hay nada esperando.</p>
          <p className="mt-1 text-ink-soft">
            Cuando una empresa mande algo por aprobar o alguien haga un reporte, aparece aquí.
          </p>
        </Tarjeta>
      ) : (
        <ul className="flex flex-col gap-3">
          {porRevisar.map((e) => (
            <li
              key={`${e.tipo}-${e.id}`}
              className="flex flex-col gap-4 rounded-tarjeta border border-mist bg-paper-2 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
            >
              <div className="min-w-0">
                <h2 className="text-lg font-semibold break-words text-navy">{e.empresa}</h2>
                <p className="text-ink-soft">
                  {NOMBRE_REVISION[e.tipo]}
                  {e.detalle && ` · ${e.detalle}`}
                </p>
                <p className="text-sm text-ink-muted">
                  {espera(e.desde, ahora)}
                  {pasoElPlazo(e.desde, ahora) && (
                    <strong className="font-semibold text-orange-texto"> · Con atraso</strong>
                  )}
                </p>
              </div>
              <Link
                to={e.ruta}
                className={clasesBoton("contorno")}
                aria-label={`Revisar ${e.empresa}: ${NOMBRE_REVISION[e.tipo]}`}
              >
                Revisar
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Buscar una empresa</h2>
        <Form method="get" role="search" className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <Campo
              etiqueta="Nombre o RFC completo"
              name="buscar"
              type="search"
              defaultValue={buscado}
              maxLength={80}
            />
          </div>
          <Boton type="submit" variante="contorno" cargando={buscando}>
            Buscar
          </Boton>
        </Form>
        {encontradas &&
          (encontradas.length > 0 ? (
            <Empresas lista={encontradas} />
          ) : (
            <p className="text-ink-soft">No encontré ninguna con ese nombre o RFC.</p>
          ))}
        <p className="text-ink-soft">
          {"¿Buscas a una persona? "}
          <Link
            to="/admin/usuarios"
            className="inline-flex min-h-11 items-center text-sky-600 underline underline-offset-4"
          >
            Ver cuentas
          </Link>
        </p>
      </section>

      {detenidas.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-xl font-semibold">Pausadas, suspendidas o en cierre</h2>
          <Empresas lista={detenidas} />
        </section>
      )}

      <section className="flex flex-col items-start gap-1">
        <h2 className="text-xl font-semibold">Headhunting</h2>
        <p className="text-ink-soft">Los puestos que las empresas nos pidieron buscar.</p>
        <Link
          to="/admin/headhunting"
          className="inline-flex min-h-11 items-center self-start text-sky-600 underline underline-offset-4"
        >
          Ver las solicitudes
        </Link>
      </section>

      <section className="flex flex-col items-start gap-1">
        <h2 className="text-xl font-semibold">Tablero</h2>
        <p className="text-ink-soft">Cómo vamos contra las metas.</p>
        <Link
          to="/admin/tablero"
          className="inline-flex min-h-11 items-center self-start text-sky-600 underline underline-offset-4"
        >
          Ver el tablero
        </Link>
      </section>

      <section className="flex flex-col items-start gap-1">
        <h2 className="text-xl font-semibold">Salud de la app</h2>
        <p className="text-ink-soft">Qué tan rápida es para las personas y qué les falla.</p>
        <Link
          to="/admin/salud"
          className="inline-flex min-h-11 items-center self-start text-sky-600 underline underline-offset-4"
        >
          Ver la salud
        </Link>
      </section>

      <section className="flex flex-col items-start gap-1">
        <h2 className="text-xl font-semibold">Coincidencia</h2>
        <p className="text-ink-soft">Cuánto cuentan la zona, el turno, el sueldo y lo demás.</p>
        <Link
          to="/admin/coincidencia"
          className="inline-flex min-h-11 items-center self-start text-sky-600 underline underline-offset-4"
        >
          Ver los pesos
        </Link>
      </section>

      <section className="flex flex-col items-start gap-1">
        <h2 className="text-xl font-semibold">Ajustes</h2>
        <p className="text-ink-soft">Los límites y plazos de la app.</p>
        <Link
          to="/admin/ajustes"
          className="inline-flex min-h-11 items-center self-start text-sky-600 underline underline-offset-4"
        >
          Ver los ajustes
        </Link>
      </section>

      <section className="flex flex-col items-start gap-1">
        <h2 className="text-xl font-semibold">Bitácora</h2>
        <p className="text-ink-soft">Quién hizo qué y cuándo.</p>
        <Link
          to="/admin/bitacora"
          className="inline-flex min-h-11 items-center self-start text-sky-600 underline underline-offset-4"
        >
          Ver la bitácora
        </Link>
      </section>

      <section className="flex flex-col items-start gap-1">
        <h2 className="text-xl font-semibold">Exportar</h2>
        <p className="text-ink-soft">Candidatos, empresas y vacantes, para abrirlos en Excel.</p>
        <Link
          to="/admin/exportar"
          className="inline-flex min-h-11 items-center self-start text-sky-600 underline underline-offset-4"
        >
          Bajar una lista
        </Link>
      </section>

      <section className="flex flex-col items-start gap-1">
        <h2 className="text-xl font-semibold">Pre-registros</h2>
        <p className="text-ink-soft">Quienes apartaron su lugar antes del lanzamiento.</p>
        <Link
          to="/admin/pre-registros"
          className="inline-flex min-h-11 items-center self-start text-sky-600 underline underline-offset-4"
        >
          Ver los pre-registros
        </Link>
      </section>

      <section className="flex flex-col items-start gap-3">
        <h2 className="text-xl font-semibold">Avisos por correo</h2>
        <p className="text-ink-soft">
          {conCorreo
            ? "Te escribo cuando llega algo por revisar, de 8 de la mañana a 8 de la noche, y te lo recuerdo si se atrasa."
            : "Están apagados: solo te enteras si entras aquí."}
        </p>
        {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
        <Form method="post">
          <input type="hidden" name="administracion" value={conCorreo ? "nunca" : "siempre"} />
          <Boton
            type="submit"
            variante="contorno"
            cargando={navegacion.formData?.has("administracion") ?? false}
          >
            {conCorreo ? "Dejar de recibirlos" : "Volver a recibirlos"}
          </Boton>
        </Form>
      </section>
    </MarcoAdmin>
  );
}
