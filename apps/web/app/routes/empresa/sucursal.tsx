import { esquemaSucursal, esquemaSucursalConActual } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { useState } from "react";
import { data, Form, redirect, useNavigation } from "react-router";
import { servicioDeVerificacion } from "../../../server/dominios/empresa";
import { datosDeFormulario, NoEncontrado, validar, verificarOrigen } from "../../../server/nucleo";
import { useValidacion } from "../../features/formularios/useValidacion";
import { CamposDomicilio } from "../../features/registro-empresa/CamposDomicilio";
import { DomicilioConMapa } from "../../features/registro-empresa/DomicilioConMapa";
import { type Busqueda, MapaUbicacion } from "../../features/registro-empresa/MapaUbicacion";
import { AccionRegistro, GrupoRegistro } from "../../features/registro-empresa/MarcoRegistro";
import { PasoRegistro } from "../../features/registro-empresa/PasoRegistro";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import type { Route } from "./+types/sucursal";
import {
  encabezadosConUbicacion,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
  idDeSucursal,
} from "./acceso.server";

// RF-103, RF-110 · Una sucursal de una empresa con varias: nombre corto, domicilio y pin del mapa
// (D-074). Sirve para /empresa/sucursales/nueva (sin id) y /empresa/sucursales/:id. Mientras la
// empresa se registra es parte de la etapa 2 (modo enfoque, D-073); ya verificada, va en el panel.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Sucursal · InariMex" }];
}

export const headers = encabezadosConUbicacion;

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
        enRegistro: editable,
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
        pin:
          sucursal?.latitud != null && sucursal.longitud != null
            ? { latitud: sucursal.latitud, longitud: sucursal.longitud }
            : null,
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
    // En el registro regresa a la lista de la etapa 2; ya verificada, a Sucursales del panel.
    const { editable } = await servicio.expediente(acceso.usuario.id);
    return redirect(editable ? "/empresa/verificacion/domicilio" : "/empresa/sucursales", {
      headers: encabezados,
    });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function SucursalDeEmpresa({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { empresa, nueva, bloqueado, valores, pideNombreActual, enRegistro } = loaderData;
  const { campo, formulario } = useValidacion(
    pideNombreActual ? esquemaSucursalConActual : esquemaSucursal,
    actionData,
  );
  const [nombreCorto, setNombreCorto] = useState(valores.nombreCorto);
  const [busqueda, setBusqueda] = useState<Busqueda | null>(null);

  const contenido = bloqueado ? (
    <Aviso tono="info" titulo="Esta sucursal no se puede cambiar por ahora">
      La estamos revisando o ya está verificada.
    </Aviso>
  ) : (
    <Form method="post" {...formulario}>
      <DomicilioConMapa
        campos={
          <div className="flex flex-col gap-8">
            {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
            <GrupoRegistro
              titulo="Cómo la distingues"
              texto={
                <>
                  Los candidatos verán{" "}
                  <span className="font-semibold text-navy">
                    {empresa} {nombreCorto.trim() || "Neza"}
                  </span>
                </>
              }
            >
              {pideNombreActual && (
                <Campo
                  {...campo("nombreActual")}
                  etiqueta="¿Cómo le dicen a la que ya tienes?"
                  maxLength={60}
                  placeholder="Ej. Centro"
                />
              )}
              <Campo
                {...campo("nombreCorto")}
                etiqueta={nueva ? "¿Cómo le dicen a la nueva?" : "¿Cómo le dicen a esta sucursal?"}
                maxLength={60}
                placeholder="Ej. Neza"
                value={nombreCorto}
                onChange={(e) => setNombreCorto(e.currentTarget.value)}
              />
            </GrupoRegistro>
            <GrupoRegistro
              titulo="Dónde está"
              texto="Aquí también serán las entrevistas. No puede ser una casa particular."
            >
              <CamposDomicilio valores={valores} campo={campo} alTerminar={setBusqueda} />
            </GrupoRegistro>
            <AccionRegistro>
              <Boton type="submit" anchoCompleto cargando={enviando}>
                Guardar sucursal
              </Boton>
            </AccionRegistro>
          </div>
        }
        mapa={<MapaUbicacion inicial={loaderData.pin} busqueda={busqueda} />}
      />
    </Form>
  );

  if (enRegistro) {
    return (
      <PasoRegistro
        paso="domicilio"
        pregunta={
          nueva
            ? "Agrega una sucursal"
            : valores.nombreCorto
              ? `Sucursal ${valores.nombreCorto}`
              : "Tu primera sucursal"
        }
        ayuda="Cada vacante sale de una sucursal, con su propio domicilio."
        regresar="/empresa/verificacion/domicilio"
      >
        {contenido}
      </PasoRegistro>
    );
  }
  return (
    <MarcoEmpresa
      ancho="amplio"
      regresar={{ a: "/empresa/sucursales", texto: "Sucursales" }}
      titulo={nueva ? "Agrega una sucursal" : valores.nombreCorto || "Tu sucursal"}
      detalle={
        nueva ? "Revisamos solo el domicilio nuevo antes de que publiques desde ahí." : undefined
      }
    >
      {contenido}
    </MarcoEmpresa>
  );
}
