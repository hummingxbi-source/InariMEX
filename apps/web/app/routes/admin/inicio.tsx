import { esquemaPreferenciaAvisos } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, clasesBoton, Tarjeta } from "@inarimex/ui";
import { data, Form, Link, useNavigation } from "react-router";
import {
  servicioDePreferencias,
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
} from "../../features/admin/textos";
import type { Route } from "./+types/inicio";
import {
  encabezadosPrivados,
  entrarComoAdmin,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

// Cola de verificación de empresas: lo más antiguo primero. PENDIENTE (C): tablero (RF-80) y
// moderación.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Empresas por revisar · InariMex" }, { name: "robots", content: "noindex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarComoAdmin(request, env);
  try {
    const servicio = servicioDeVerificaciones(sesion, env);
    const buscado = new URL(request.url).searchParams.get("buscar");
    const [cola, encontradas, preferencia] = await Promise.all([
      servicio.cola(),
      servicio.buscar(buscado),
      servicioDePreferencias(sesion, env).mia(),
    ]);
    return data(
      {
        ...cola,
        buscado: buscado ?? "",
        encontradas,
        conCorreo: preferencia.frecuencia !== "nunca",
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
    const { frecuencia } = validar(
      esquemaPreferenciaAvisos,
      datosDeFormulario(await request.formData()),
    );
    await servicioDePreferencias(acceso.sesion, env).guardar(frecuencia);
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
  const { porRevisar, porBorrar, en69b, detenidas, buscado, encontradas, conCorreo, ahora } =
    loaderData;
  const navegacion = useNavigation();
  const buscando = navegacion.location?.search.includes("buscar=") ?? false;
  return (
    <MarcoAdmin
      titulo="Empresas por revisar"
      detalle="Les prometimos respuesta en hasta 1 día hábil. Arriba está quien lleva más tiempo esperando."
    >
      {porBorrar.length > 0 && (
        <Aviso tono="error">
          <p>Quedaron documentos personales sin borrar. Ábrela y bórralos:</p>
          <ul className="mt-1">
            {porBorrar.map((e) => (
              <li key={e.id}>
                <Link to={`/admin/empresas/${e.id}`} className="underline underline-offset-4">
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
                  className="underline underline-offset-4"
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
          <p className="text-lg text-navy">No hay empresas esperando.</p>
          <p className="mt-1 text-ink-soft">
            Cuando una mande sus datos, aparece aquí para que la revises.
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
                <p className="text-sm text-ink-muted">{espera(e.desde, ahora)}</p>
              </div>
              <Link
                to={`/admin/empresas/${e.empresaId}?revisar=${e.id}`}
                className={clasesBoton("contorno")}
                aria-label={`Revisar ${e.empresa}`}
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
      </section>

      {detenidas.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-xl font-semibold">Pausadas, suspendidas o en cierre</h2>
          <Empresas lista={detenidas} />
        </section>
      )}

      <section className="flex flex-col items-start gap-3">
        <h2 className="text-xl font-semibold">Avisos por correo</h2>
        <p className="text-ink-soft">
          {conCorreo
            ? "Te escribo cuando llega algo por revisar, de 8 de la mañana a 8 de la noche."
            : "Están apagados: solo te enteras si entras aquí."}
        </p>
        {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
        <Form method="post">
          <input type="hidden" name="frecuencia" value={conCorreo ? "nunca" : "siempre"} />
          <Boton
            type="submit"
            variante="contorno"
            cargando={navegacion.formData?.has("frecuencia") ?? false}
          >
            {conCorreo ? "Dejar de recibirlos" : "Volver a recibirlos"}
          </Boton>
        </Form>
      </section>
    </MarcoAdmin>
  );
}
