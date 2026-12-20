import { Aviso, Boton } from "@inarimex/ui";
import type { ReactNode } from "react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeVerificacion } from "../../../server/dominios/empresa";
import { verificarOrigen } from "../../../server/nucleo";
import { NOMBRE_SECTOR } from "../../features/cv/textos";
import { AvisoRevision } from "../../features/registro-empresa/AvisoRevision";
import { AccionRegistro } from "../../features/registro-empresa/MarcoRegistro";
import { PasoRegistro } from "../../features/registro-empresa/PasoRegistro";
import type { Route } from "./+types/verificacion-revisar";
import {
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";
import { RUTA_PENDIENTE } from "./documentos.server";

// D-073 · "Revisa y envía": todo lo capturado junto, por etapa, con "Cambiar" en cada grupo, y el
// único botón que manda a revisión. Si algo falta, lleva directo a esa pantalla.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Revisa y envía · InariMex" }];
}

export const headers = encabezadosPrivados;

const celularLegible = (c: string) =>
  c.length === 10 ? `${c.slice(0, 2)} ${c.slice(2, 6)} ${c.slice(6)}` : c;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
  try {
    const e = await servicioDeVerificacion(sesion, env).expediente(usuario.id);
    if (!e.editable) throw redirect("/empresa/verificacion", { headers: encabezados });
    if (e.faltan[0]) throw redirect(RUTA_PENDIENTE[e.faltan[0]], { headers: encabezados });
    return data(
      {
        estado: e.empresa.estadoVerificacion,
        motivo: e.motivo,
        empresa: e.empresa.nombreComercial,
        sector: NOMBRE_SECTOR[e.empresa.sector],
        marca: e.empresa.marca,
        varias: e.varias,
        sucursales: e.sucursales.map((s) => ({
          id: s.id,
          nombre: s.nombreCorto,
          domicilio: [s.domicilio, s.municipio, s.cp].filter(Boolean).join(", "),
          conPin: s.latitud !== null,
        })),
        fiscales: {
          rfc: e.rfc?.rfc ?? "",
          razonSocial: e.rfc?.razonSocial ?? "",
          cpFiscal: e.rfc?.cpFiscal ?? "",
        },
        contacto: {
          puesto: e.empresa.puesto ?? "",
          celular: celularLegible(e.empresa.celular ?? ""),
        },
        conIdentificacion: e.pideIdentificacion,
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
    const { falta } = await servicioDeVerificacion(acceso.sesion, env).enviar(acceso.usuario.id);
    if (falta) return redirect(RUTA_PENDIENTE[falta], { headers: encabezados });
    return redirect("/empresa/verificacion", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

/** Un grupo de lo capturado, con su "Cambiar" que lleva a la pantalla donde se escribió. */
function Grupo({
  titulo,
  cambiar,
  children,
}: {
  titulo: string;
  cambiar: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 border-t border-mist pt-5">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-semibold text-navy">{titulo}</h2>
        <Link
          to={cambiar}
          className="inline-flex min-h-11 items-center font-medium text-sky-600 underline-offset-4 hover:underline"
        >
          Cambiar<span className="sr-only"> {titulo.toLowerCase()}</span>
        </Link>
      </div>
      <dl className="flex flex-col gap-3">{children}</dl>
    </section>
  );
}

function Dato({ nombre, children }: { nombre: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-4">
      <dt className="text-sm text-ink-muted sm:w-44 sm:shrink-0 sm:pt-0.5">{nombre}</dt>
      <dd className="font-medium break-words text-navy">{children}</dd>
    </div>
  );
}

export default function Revisar({ loaderData: d, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  return (
    <PasoRegistro
      paso="revisar"
      pregunta="Revisa y envía"
      ayuda="Así nos llegan tus datos. Si algo no está bien, cámbialo antes de enviar."
      regresar={
        d.conIdentificacion
          ? "/empresa/verificacion/identificacion"
          : "/empresa/verificacion/contacto"
      }
    >
      <AvisoRevision estado={d.estado} motivo={d.motivo} />
      {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
      <div className="flex flex-col gap-6">
        <Grupo titulo="Tu empresa" cambiar="/empresa/perfil?registro=si">
          <Dato nombre="Nombre">{d.empresa}</Dato>
          <Dato nombre="Sector">{d.sector}</Dato>
          {d.marca && <Dato nombre="Marca">{d.marca}</Dato>}
        </Grupo>
        <Grupo titulo="Dónde contratas" cambiar="/empresa/verificacion/domicilio">
          {d.sucursales.map((s) => (
            <Dato key={s.id} nombre={d.varias ? (s.nombre ?? "Sucursal") : "Domicilio"}>
              {s.domicilio}
              {!s.conPin && (
                <span className="block text-sm font-normal text-ink-muted">
                  Sin ubicación en el mapa: usaremos el código postal.
                </span>
              )}
            </Dato>
          ))}
        </Grupo>
        <Grupo titulo="Verificación" cambiar="/empresa/verificacion">
          <Dato nombre="RFC">
            <span className="tabular-nums">{d.fiscales.rfc}</span>
          </Dato>
          <Dato nombre="Razón social">{d.fiscales.razonSocial}</Dato>
          <Dato nombre="Código postal fiscal">
            <span className="tabular-nums">{d.fiscales.cpFiscal}</span>
          </Dato>
          <Dato nombre="Constancia">Subida</Dato>
          {d.conIdentificacion && <Dato nombre="INE">Por los dos lados</Dato>}
        </Grupo>
        <Grupo titulo="Tu contacto" cambiar="/empresa/verificacion/contacto">
          <Dato nombre="Puesto">{d.contacto.puesto}</Dato>
          <Dato nombre="Celular">
            <span className="tabular-nums">{d.contacto.celular}</span>
          </Dato>
        </Grupo>
      </div>
      <Form method="post">
        <AccionRegistro>
          <Boton type="submit" anchoCompleto cargando={enviando}>
            Enviar a revisión
          </Boton>
        </AccionRegistro>
      </Form>
    </PasoRegistro>
  );
}
