import { esquemaFiltrosBitacora } from "@inarimex/esquemas";
import { Boton, Campo } from "@inarimex/ui";
import { data, Form, Link, useNavigation } from "react-router";
import { repositorioDeBitacora } from "../../../server/dominios/plataforma";
import { nombreDeAjuste } from "../../features/admin/ajustes";
import { ACCIONES, NOMBRE_QUIEN, NOMBRE_TEMA, textoDeAccion } from "../../features/admin/bitacora";
import { MarcoAdmin } from "../../features/admin/MarcoAdmin";
import { fechaHora } from "../../features/admin/textos";
import { Seleccion } from "../../features/cv/Seleccion";
import type { Route } from "./+types/bitacora";
import { encabezadosPrivados, entrarComoAdmin, errorDeCarga } from "./acceso.server";

// Quién hizo qué y cuándo (RF-83). Solo se consulta.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Bitácora · InariMex" }, { name: "robots", content: "noindex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarComoAdmin(request, env);
  const filtros = esquemaFiltrosBitacora.parse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  try {
    const acciones = filtros.tema ? Object.keys(ACCIONES[filtros.tema]) : null;
    const pagina = await repositorioDeBitacora(sesion, env).consultar(filtros, acciones);
    return data({ filtros, ...pagina }, { headers: encabezados });
  } catch (error) {
    return errorDeCarga(error);
  }
}

const ENLACE = "inline-flex min-h-11 items-center text-sky-600 underline underline-offset-4";
const ROL = { admin: "administrador", empresa: "empresa", candidato: "candidato" } as const;
const opciones = (nombres: Record<string, string>) =>
  Object.entries(nombres).map(([valor, texto]) => ({ valor, texto }));

type Renglon = Route.ComponentProps["loaderData"]["renglones"][number];

function quien(actor: Renglon["actor"]): string {
  if (!actor) return "La app, sola";
  const nombre = actor.nombre ?? "Una cuenta que ya se borró";
  return actor.rol ? `${nombre} (${ROL[actor.rol]})` : nombre;
}

function Movimiento({ renglon }: { renglon: Renglon }) {
  const { empresaId, cuentaId, detalle } = renglon;
  const recurso =
    renglon.recursoTipo === "config" ? nombreDeAjuste(renglon.recurso) : renglon.recurso;
  const ruta = cuentaId
    ? `/admin/usuarios/${cuentaId}`
    : empresaId && `/admin/empresas/${empresaId}`;
  return (
    <li className="py-4">
      <p className="font-medium break-words text-navy">{textoDeAccion(renglon)}</p>
      {recurso &&
        (ruta ? (
          <Link to={ruta} className={`${ENLACE} max-w-full break-words`}>
            {recurso}
          </Link>
        ) : (
          <p className="break-words text-ink-soft">{recurso}</p>
        ))}
      {detalle.motivo && <p className="break-words text-ink-soft">{`Motivo: ${detalle.motivo}`}</p>}
      <p className="text-sm break-words text-ink-muted">
        {`${quien(renglon.actor)} · ${fechaHora(renglon.fecha)}`}
      </p>
    </li>
  );
}

export default function Bitacora({ loaderData }: Route.ComponentProps) {
  const { filtros, renglones, siguiente } = loaderData;
  const { antes, ...sinPagina } = filtros;
  const cargando = useNavigation().state !== "idle";
  const direccion = (cambios: Record<string, string | number | undefined>) => {
    const busqueda = new URLSearchParams();
    for (const [clave, valor] of Object.entries({ ...sinPagina, ...cambios })) {
      if (valor !== undefined) busqueda.set(clave, String(valor));
    }
    const texto = busqueda.toString();
    return texto ? `/admin/bitacora?${texto}` : "/admin/bitacora";
  };
  const hayFiltros = Object.values(sinPagina).some((valor) => valor !== undefined);

  return (
    <MarcoAdmin
      titulo="Bitácora"
      detalle="Quién hizo qué y cuándo. No se puede editar ni borrar."
      regresar={{ a: "/admin", texto: "Por revisar" }}
    >
      <Form
        key={direccion({})}
        method="get"
        role="search"
        className="grid items-end gap-4 sm:grid-cols-2"
      >
        {filtros.sobre && <input type="hidden" name="sobre" value={filtros.sobre} />}
        <Seleccion
          etiqueta="Qué"
          name="tema"
          vacio="Todo"
          defaultValue={filtros.tema ?? ""}
          opciones={opciones(NOMBRE_TEMA)}
        />
        <Seleccion
          etiqueta="Quién"
          name="quien"
          vacio="Cualquiera"
          defaultValue={filtros.quien ?? ""}
          opciones={opciones(NOMBRE_QUIEN)}
        />
        <Campo etiqueta="Desde" name="desde" type="date" defaultValue={filtros.desde} />
        <Campo etiqueta="Hasta" name="hasta" type="date" defaultValue={filtros.hasta} />
        <Boton type="submit" cargando={cargando} className="sm:col-span-2">
          Filtrar
        </Boton>
      </Form>

      <section className="flex flex-col gap-2">
        {filtros.sobre && (
          <p className="text-ink-soft">Solo la actividad de una cuenta o una empresa.</p>
        )}
        {hayFiltros && (
          <Link to="/admin/bitacora" className={`${ENLACE} self-start`}>
            Quitar los filtros
          </Link>
        )}
        {renglones.length === 0 ? (
          <p className="text-lg text-navy">No hay nada que mostrar con estos filtros.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-mist">
            {renglones.map((r) => (
              <Movimiento key={r.id} renglon={r} />
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-x-6">
          {antes && (
            <Link to={direccion({})} className={ENLACE}>
              Ir a lo más nuevo
            </Link>
          )}
          {siguiente && (
            <Link to={direccion({ antes: siguiente })} className={ENLACE}>
              Ver más antiguos
            </Link>
          )}
        </div>
      </section>
    </MarcoAdmin>
  );
}
