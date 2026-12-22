import { Aviso, Boton, Campo, clasesBoton, Tarjeta } from "@inarimex/ui";
import { data, Form, Link, useNavigation } from "react-router";
import { servicioDeVerificaciones } from "../../../server/dominios/plataforma";
import { MarcoAdmin } from "../../features/admin/MarcoAdmin";
import {
  type EstadoSeguridad,
  espera,
  NOMBRE_ESTADO,
  NOMBRE_REVISION,
  NOMBRE_SEGURIDAD,
} from "../../features/admin/textos";
import type { Route } from "./+types/inicio";
import { encabezadosPrivados, entrarComoAdmin, errorDeCarga } from "./acceso.server";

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
    const [cola, encontradas] = await Promise.all([servicio.cola(), servicio.buscar(buscado)]);
    return data(
      { ...cola, buscado: buscado ?? "", encontradas, ahora: Date.now() },
      { headers: encabezados },
    );
  } catch (error) {
    return errorDeCarga(error);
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

export default function ColaDeVerificacion({ loaderData }: Route.ComponentProps) {
  const { porRevisar, porBorrar, en69b, detenidas, buscado, encontradas, ahora } = loaderData;
  const buscando = useNavigation().location?.search.includes("buscar=") ?? false;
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
    </MarcoAdmin>
  );
}
