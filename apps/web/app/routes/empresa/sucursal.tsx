import { esquemaSucursal } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, IconoRegresar } from "@inarimex/ui";
import { useState } from "react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeVerificacion } from "../../../server/dominios/empresa";
import { datosDeFormulario, NoEncontrado, validar, verificarOrigen } from "../../../server/nucleo";
import { CamposDomicilio } from "../../features/registro-empresa/CamposDomicilio";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import type { Route } from "./+types/sucursal";
import {
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
  idDeSucursal,
} from "./acceso.server";

// RF-103, RF-110 · Una sucursal de una empresa con varias: nombre corto y domicilio. Sirve para
// /empresa/sucursales/nueva (sin id) y /empresa/sucursales/:id.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Sucursal · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
  try {
    const id = params.id === undefined ? null : idDeSucursal(params);
    const { empresa, sucursales, editable } = await servicioDeVerificacion(sesion, env).expediente(
      usuario.id,
    );
    const sucursal = id ? sucursales.find((l) => l.id === id) : undefined;
    if (id && !sucursal) throw new NoEncontrado();
    return data(
      {
        empresa: empresa.nombreComercial,
        nueva: !id,
        // Al abrir la segunda, la que ya tenía también necesita nombre.
        pideNombreActual: !id && sucursales.some((s) => s.nombreCorto === null),
        bloqueado:
          !editable && !(empresa.verificada && sucursal?.estadoVerificacion !== "verificada"),
        valores: {
          nombreCorto: sucursal?.nombreCorto ?? "",
          domicilio: sucursal?.domicilio ?? "",
          municipio: sucursal?.municipio ?? "",
          cp: sucursal?.cp ?? "",
        },
      },
      { headers: encabezados },
    );
  } catch (error) {
    errorDeCarga(error, encabezados);
  }
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const id = params.id === undefined ? null : idDeSucursal(params);
    const datos = validar(esquemaSucursal, datosDeFormulario(await request.formData()));
    const servicio = servicioDeVerificacion(acceso.sesion, env);
    await servicio.guardarSucursal(acceso.usuario.id, id, datos);
    // La primera se captura antes que los datos fiscales; después regresa a la lista. Con la empresa
    // ya verificada, la lista lleva sola al resumen.
    const { faltan } = await servicio.expediente(acceso.usuario.id);
    return redirect(
      faltan.includes("fiscales") ? "/empresa/verificacion" : "/empresa/verificacion/domicilio",
      { headers: encabezados },
    );
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function SucursalDeEmpresa({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { empresa, nueva, bloqueado, valores, pideNombreActual } = loaderData;
  const campos = actionData?.campos ?? {};
  const [nombreCorto, setNombreCorto] = useState(valores.nombreCorto);

  return (
    <MarcoEmpresa empresa={empresa}>
      <Link
        to="/empresa/verificacion/domicilio"
        className="inline-flex min-h-11 items-center gap-1.5 self-start text-sky-600 hover:underline"
      >
        <IconoRegresar tamano={18} />
        Tus sucursales
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">
          {nueva ? "Agrega una sucursal" : valores.nombreCorto || "Tu primera sucursal"}
        </h1>
        <p className="text-ink-soft">Cada vacante sale de una sucursal, con su propio domicilio.</p>
      </header>

      {bloqueado ? (
        <Aviso tono="info" titulo="Esta sucursal no se puede cambiar por ahora">
          Lo estamos revisando o ya está verificado.
        </Aviso>
      ) : (
        <Form method="post" noValidate className="flex flex-col gap-6">
          {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
          {pideNombreActual && (
            <Campo
              etiqueta="¿Cómo le dicen a la que ya tienes?"
              name="nombreActual"
              maxLength={60}
              placeholder="Ej. Centro"
              ayuda="Para distinguirlas en tus vacantes."
              error={campos.nombreActual}
            />
          )}
          <Campo
            etiqueta={nueva ? "¿Cómo le dicen a la nueva?" : "¿Cómo le dicen a esta sucursal?"}
            name="nombreCorto"
            maxLength={60}
            placeholder="Ej. Neza"
            value={nombreCorto}
            onChange={(e) => setNombreCorto(e.currentTarget.value)}
            ayuda={
              <>
                Los candidatos verán{" "}
                <span className="font-semibold text-navy">
                  {empresa} {nombreCorto.trim() || "Neza"}
                </span>
              </>
            }
            error={campos.nombreCorto}
          />
          <CamposDomicilio valores={valores} campos={campos} />
          <p className="text-sm text-ink-muted">
            Aquí también serán las entrevistas. No puede ser una casa particular.
          </p>
          <Boton type="submit" anchoCompleto cargando={enviando}>
            Guardar sucursal
          </Boton>
        </Form>
      )}
    </MarcoEmpresa>
  );
}
