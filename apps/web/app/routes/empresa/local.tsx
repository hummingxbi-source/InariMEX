import { esquemaLocal } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, IconoRegresar } from "@inarimex/ui";
import { useState } from "react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeVerificacion } from "../../../server/dominios/empresa";
import { datosDeFormulario, NoEncontrado, validar, verificarOrigen } from "../../../server/nucleo";
import { CamposDomicilio } from "../../features/registro-empresa/CamposDomicilio";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import type { Route } from "./+types/local";
import {
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
  idDeLocal,
} from "./acceso.server";

// RF-103, RF-110 · Un local de una empresa con varios: nombre corto y domicilio. Sirve para
// /empresa/locales/nuevo (sin id) y /empresa/locales/:id.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Local · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
  try {
    const id = params.id === undefined ? null : idDeLocal(params);
    const { empresa, locales, editable } = await servicioDeVerificacion(sesion, env).expediente(
      usuario.id,
    );
    const local = id ? locales.find((l) => l.id === id) : undefined;
    if (id && !local) throw new NoEncontrado();
    return data(
      {
        empresa: empresa.nombreComercial,
        nuevo: !id,
        bloqueado: !editable && !(empresa.verificada && local?.estadoVerificacion !== "verificada"),
        valores: {
          nombreCorto: local?.nombreCorto ?? "",
          domicilio: local?.domicilio ?? "",
          municipio: local?.municipio ?? "",
          cp: local?.cp ?? "",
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
    const id = params.id === undefined ? null : idDeLocal(params);
    const datos = validar(esquemaLocal, datosDeFormulario(await request.formData()));
    await servicioDeVerificacion(acceso.sesion, env).guardarLocal(acceso.usuario.id, id, datos);
    return redirect("/empresa/verificacion", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function LocalDeEmpresa({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { empresa, nuevo, bloqueado, valores } = loaderData;
  const campos = actionData?.campos ?? {};
  const [nombreCorto, setNombreCorto] = useState(valores.nombreCorto);

  return (
    <MarcoEmpresa empresa={empresa}>
      <Link
        to="/empresa/verificacion"
        className="inline-flex min-h-11 items-center gap-1.5 self-start text-sky-600 hover:underline"
      >
        <IconoRegresar tamano={18} />
        Tus locales
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">
          {nuevo ? "Agrega un local" : valores.nombreCorto || "Tu primer local"}
        </h1>
        <p className="text-ink-soft">Cada vacante sale de un local, con su propio domicilio.</p>
      </header>

      {bloqueado ? (
        <Aviso tono="info" titulo="Este local no se puede cambiar por ahora">
          Lo estamos revisando o ya está verificado.
        </Aviso>
      ) : (
        <Form method="post" noValidate className="flex flex-col gap-6">
          {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
          <Campo
            etiqueta="¿Cómo le dicen a este local?"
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
            Aquí serán las entrevistas. No puede ser una casa particular.
          </p>
          <Boton type="submit" anchoCompleto cargando={enviando}>
            Guardar local
          </Boton>
        </Form>
      )}
    </MarcoEmpresa>
  );
}
