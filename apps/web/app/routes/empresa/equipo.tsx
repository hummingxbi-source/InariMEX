import { esquemaAsignar } from "@inarimex/esquemas";
import { Aviso, Boton, clasesBoton, IconoAlerta, IconoFlecha, unir } from "@inarimex/ui";
import { useState } from "react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeEquipo } from "../../../server/dominios/empresa";
import {
  datosDeFormulario,
  EntradaInvalida,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { NOMBRE_ROL, RolYSucursales } from "../../features/registro-empresa/RolYSucursales";
import { inicialesEmpresa } from "../../features/vacantes/Marca";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import type { Route } from "./+types/equipo";
import {
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
  idDeEquipo,
} from "./acceso.server";

// RF-104 · Equipo: quién trabaja en la empresa, invitaciones pendientes y quién pide entrar. La abren
// el dueño y el encargado; cada quien ve solo lo que puede manejar.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Equipo · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
  try {
    const e = await servicioDeEquipo(sesion, env).ver(usuario.id);
    const nombres = new Map(
      e.sucursales.map((s) => [s.id, s.nombreCorto ?? e.empresa.nombreComercial]),
    );
    const ahora = Date.now();
    return data(
      {
        empresa: e.empresa.nombreComercial,
        esDueno: e.empresa.rol === "dueno",
        variasSucursales: e.sucursales.length > 1,
        invitada: new URL(request.url).searchParams.get("invitacion") === "lista",
        sucursales: [...nombres].map(([valor, texto]) => ({ valor, texto })),
        personas: e.personas.map((p) => ({
          id: p.id,
          nombre: p.nombre ?? p.correo,
          correo: p.correo,
          rol: p.rol,
          soyYo: p.soyYo,
          sucursales: p.sucursales.flatMap((id) => nombres.get(id) ?? []),
          editable: !p.soyYo && (e.empresa.rol === "dueno" || p.rol === "reclutador"),
        })),
        invitaciones: e.invitaciones.map((i) => ({
          id: i.id,
          correo: i.correo,
          rol: i.rol,
          sucursal: i.sucursalId ? (nombres.get(i.sucursalId) ?? null) : null,
          vencida: new Date(i.venceEn).getTime() <= ahora,
        })),
        solicitudes: e.solicitudes,
      },
      { headers: encabezados },
    );
  } catch (error) {
    errorDeCarga(error, encabezados);
  }
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const formulario = await request.formData();
    const { accion, id: crudo } = datosDeFormulario(formulario);
    const id = idDeEquipo(crudo);
    const servicio = servicioDeEquipo(acceso.sesion, env);
    if (accion === "cancelar") {
      await servicio.cancelarInvitacion(acceso.usuario.id, id);
    } else if (accion === "rechazar") {
      await servicio.resolverSolicitud(acceso.usuario.id, id, null);
    } else if (accion === "aceptar") {
      const datos = validar(esquemaAsignar, {
        rol: formulario.get("rol"),
        sucursales: formulario.getAll("sucursales"),
      });
      await servicio.resolverSolicitud(acceso.usuario.id, id, datos);
    } else {
      throw new EntradaInvalida({ formulario: "No reconocemos esa acción" });
    }
    return redirect("/empresa/equipo", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

const detalle = (rol: keyof typeof NOMBRE_ROL, sucursales: string[], mostrar: boolean) =>
  [NOMBRE_ROL[rol], ...(mostrar && sucursales.length > 0 ? [sucursales.join(", ")] : [])].join(
    " · ",
  );

export default function Equipo({ loaderData: d, actionData }: Route.ComponentProps) {
  const ocupado = useNavigation().state !== "idle";
  const campos: Record<string, string> = actionData?.campos ?? {};
  return (
    <MarcoEmpresa
      empresa={d.empresa}
      titulo="Equipo"
      detalle="Quién publica, revisa postulantes y maneja la cuenta."
    >
      {d.invitada && (
        <Aviso tono="info" titulo="Invitación lista">
          Pídele que entre a InariMex con ese correo y elija "Busco personal". Ahí verá tu
          invitación. Vence en 7 días.
        </Aviso>
      )}
      {actionData?.error && <Aviso tono="error">{campos.sucursales ?? actionData.error}</Aviso>}

      {d.solicitudes.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold text-navy">
            Piden entrar a tu empresa{" "}
            <span className="font-normal text-ink-muted tabular-nums">{d.solicitudes.length}</span>
          </h2>
          {d.solicitudes.map((s) => (
            <Solicitud
              key={s.id}
              s={s}
              sucursales={d.sucursales}
              campos={campos}
              ocupado={ocupado}
            />
          ))}
        </section>
      )}

      <Link to="/empresa/equipo/invitar" className={clasesBoton("principal", true)}>
        Invitar a alguien
      </Link>

      <ul className="flex flex-col divide-y divide-mist rounded-tarjeta border border-mist bg-paper-2">
        {d.personas.map((p) => {
          const contenido = (
            <>
              <span
                aria-hidden="true"
                className={unir(
                  "flex size-11 shrink-0 items-center justify-center rounded-full font-semibold",
                  p.soyYo ? "bg-navy text-paper-2" : "bg-sky-200 text-navy",
                )}
              >
                {inicialesEmpresa(p.nombre)}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold text-navy">
                  {p.nombre}
                  {p.soyYo && <span className="font-normal text-ink-muted"> (tú)</span>}
                </span>
                <span className="text-sm text-ink-soft">
                  {detalle(p.rol, p.sucursales, d.variasSucursales)}
                </span>
                <span className="truncate text-sm text-ink-muted">{p.correo}</span>
              </span>
            </>
          );
          const clases = "flex min-h-16 items-center gap-3 px-4 py-3";
          return (
            <li key={p.id}>
              {p.editable ? (
                <Link to={`/empresa/equipo/${p.id}`} className={`${clases} hover:bg-sky-100`}>
                  {contenido}
                  <IconoFlecha tamano={18} className="shrink-0 text-sky-600" />
                </Link>
              ) : (
                <div className={clases}>{contenido}</div>
              )}
            </li>
          );
        })}
      </ul>

      {d.invitaciones.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold text-navy">Invitaciones sin aceptar</h2>
          <ul className="flex flex-col divide-y divide-mist rounded-tarjeta border border-mist bg-paper-2">
            {d.invitaciones.map((i) => (
              <li key={i.id} className="flex items-center gap-3 px-4 py-3">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium text-navy">{i.correo}</span>
                  <span className="text-sm text-ink-soft">
                    {detalle(i.rol, i.sucursal ? [i.sucursal] : [], d.variasSucursales)}
                  </span>
                  {i.vencida && (
                    <span className="text-sm text-orange-texto">Venció. Invítala otra vez.</span>
                  )}
                </span>
                <Form method="post">
                  <input type="hidden" name="id" value={i.id} />
                  <Boton
                    type="submit"
                    name="accion"
                    value="cancelar"
                    variante="texto"
                    className="-mr-5"
                    disabled={ocupado}
                    aria-label={`Cancelar la invitación de ${i.correo}`}
                  >
                    Cancelar
                  </Boton>
                </Form>
              </li>
            ))}
          </ul>
        </section>
      )}
    </MarcoEmpresa>
  );
}

/**
 * Alguien pide entrar (D-079): quién es, por qué cuidarlo y dos salidas claras. "Dar acceso" abre
 * ahí mismo qué podrá hacer y en qué sucursal, sin cambiar de pantalla.
 */
function Solicitud({
  s,
  sucursales,
  campos,
  ocupado,
}: {
  s: { id: string; nombre: string | null; correo: string };
  sucursales: { valor: string; texto: string }[];
  campos: Record<string, string>;
  ocupado: boolean;
}) {
  const [abierta, setAbierta] = useState(Boolean(campos.rol || campos.sucursales));
  const nombre = s.nombre ?? s.correo;
  return (
    <article className="flex flex-col overflow-hidden rounded-tarjeta border border-mist bg-paper-2">
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <span
            aria-hidden="true"
            className="flex size-12 shrink-0 items-center justify-center rounded-full bg-orange-100 text-lg font-semibold text-orange-texto"
          >
            {inicialesEmpresa(nombre)}
          </span>
          <div className="flex min-w-0 flex-col">
            <p className="text-lg font-semibold text-navy">{nombre}</p>
            {s.nombre && <p className="text-sm break-words text-ink-muted">{s.correo}</p>}
          </div>
        </div>
        {!abierta && (
          <div className="flex shrink-0 flex-col-reverse gap-2 sm:flex-row sm:items-center">
            <Form method="post">
              <input type="hidden" name="id" value={s.id} />
              <Boton
                type="submit"
                name="accion"
                value="rechazar"
                variante="texto"
                anchoCompleto
                disabled={ocupado}
              >
                No la conozco
              </Boton>
            </Form>
            <Boton variante="secundario" onClick={() => setAbierta(true)}>
              Dar acceso
            </Boton>
          </div>
        )}
      </div>
      <p className="flex items-start gap-2 border-t border-mist bg-paper px-4 py-3 text-sm text-ink-soft sm:px-5">
        <IconoAlerta tamano={18} className="mt-px shrink-0 text-orange-texto" />
        Acepta solo si trabaja contigo: verá los datos de tus postulantes.
      </p>
      {abierta && (
        <Form method="post" className="flex flex-col gap-5 border-t border-mist p-4 sm:p-5">
          <input type="hidden" name="id" value={s.id} />
          <RolYSucursales
            roles={["encargado", "reclutador", "dueno"]}
            rolInicial="encargado"
            sucursales={sucursales}
            variasALaVez={false}
            campos={campos}
          />
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Boton variante="contorno" onClick={() => setAbierta(false)}>
              Cancelar
            </Boton>
            <Boton
              type="submit"
              name="accion"
              value="aceptar"
              variante="secundario"
              cargando={ocupado}
            >
              Dar acceso a {nombre.split(" ")[0]}
            </Boton>
          </div>
        </Form>
      )}
    </article>
  );
}
