import { esquemaDomicilio } from "@inarimex/esquemas";
import { Aviso, Boton } from "@inarimex/ui";
import { useState } from "react";
import { data, Form, redirect, useNavigation } from "react-router";
import { z } from "zod";
import { servicioDeVerificacion } from "../../../server/dominios/empresa";
import {
  datosDeFormulario,
  EntradaInvalida,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { useValidacion } from "../../features/formularios/useValidacion";
import { AvisoRevision } from "../../features/registro-empresa/AvisoRevision";
import { CamposDomicilio } from "../../features/registro-empresa/CamposDomicilio";
import { DomicilioConMapa } from "../../features/registro-empresa/DomicilioConMapa";
import { ListaSucursales } from "../../features/registro-empresa/ListaSucursales";
import { type Busqueda, MapaUbicacion } from "../../features/registro-empresa/MapaUbicacion";
import { AccionRegistro } from "../../features/registro-empresa/MarcoRegistro";
import { PasoRegistro } from "../../features/registro-empresa/PasoRegistro";
import {
  RESUMEN,
  useDesdeElResumen,
  vieneDelResumen,
} from "../../features/registro-empresa/resumen";
import type { Route } from "./+types/verificacion-domicilio";
import {
  encabezadosConUbicacion,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

// D-073 · Etapa 2, "Dónde contratas". Con una sucursal, su domicilio y el pin del mapa (D-074); con
// varias, la lista, y cada una se completa en /empresa/sucursales/:id. Sigue la verificación.

export function meta({ data }: Route.MetaArgs) {
  return [{ title: `${data?.varias ? "Tus sucursales" : "Dónde contratas"} · InariMex` }];
}

export const headers = encabezadosConUbicacion;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
  try {
    const e = await servicioDeVerificacion(sesion, env).expediente(usuario.id);
    if (!e.editable) throw redirect("/empresa/verificacion", { headers: encabezados });
    return data(
      {
        estado: e.empresa.estadoVerificacion,
        motivo: e.motivo,
        varias: e.varias,
        sucursales: e.sucursales.map((s) => ({
          id: s.id,
          nombreCorto: s.nombreCorto,
          domicilio: s.domicilio ?? "",
          municipio: s.municipio ?? "",
          cp: s.cp ?? "",
          latitud: s.latitud,
          longitud: s.longitud,
          estado: s.estadoVerificacion,
        })),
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
    const datos = datosDeFormulario(await request.formData());
    const servicio = servicioDeVerificacion(acceso.sesion, env);

    // Con varias sucursales el formulario no trae domicilio: ya se guardó en cada pantalla.
    if ("domicilio" in datos) {
      const id = await servicio.guardarDomicilio(
        acceso.usuario.id,
        validar(esquemaDomicilio, datos),
      );
      if (datos.intento === "varias") {
        return redirect(`/empresa/sucursales/${id}`, { headers: encabezados });
      }
    } else {
      const { faltan } = await servicio.expediente(acceso.usuario.id);
      if (faltan.includes("domicilio")) {
        throw new EntradaInvalida({ sucursales: "Completa el nombre y el domicilio de cada una" });
      }
    }
    return redirect(vieneDelResumen(request) ? RESUMEN : "/empresa/verificacion", {
      headers: encabezados,
    });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function VerificacionDomicilio({ loaderData: d, actionData }: Route.ComponentProps) {
  const navegacion = useNavigation();
  const intento =
    navegacion.state === "submitting" ? navegacion.formData?.get("intento") : undefined;
  const unica = d.varias ? undefined : d.sucursales[0];
  // Con varias no hay campos aquí: cada sucursal se llena en su pantalla.
  const { campo, errores, formulario } = useValidacion(
    unica ? esquemaDomicilio : z.object({}),
    actionData,
  );
  const [busqueda, setBusqueda] = useState<Busqueda | null>(null);
  const alResumen = useDesdeElResumen();
  const guardar = (
    <AccionRegistro>
      <Boton
        type="submit"
        name="intento"
        value="seguir"
        anchoCompleto
        cargando={intento === "seguir"}
      >
        {alResumen ? "Guardar y volver al resumen" : "Guardar y seguir"}
      </Boton>
    </AccionRegistro>
  );

  return (
    <PasoRegistro
      paso="domicilio"
      pregunta={d.varias ? "¿Dónde están tus sucursales?" : "¿Dónde está tu sucursal?"}
      ayuda={
        d.varias
          ? "Cada vacante sale de una sucursal, con su propio domicilio."
          : "Donde va a trabajar la gente y donde la entrevistas."
      }
      regresar={
        alResumen ? { a: RESUMEN, texto: "Volver al resumen" } : "/empresa/perfil?registro=si"
      }
    >
      <AvisoRevision estado={d.estado} motivo={d.motivo} />
      <Form method="post" {...formulario} className="flex flex-col gap-6">
        {actionData?.error && <Aviso tono="error">{errores.sucursales ?? actionData.error}</Aviso>}
        {unica ? (
          <DomicilioConMapa
            campos={
              <>
                <CamposDomicilio valores={unica} campo={campo} alTerminar={setBusqueda} />
                {/* Guarda lo escrito antes de pasar a la pantalla de la sucursal. */}
                <Boton
                  type="submit"
                  name="intento"
                  value="varias"
                  variante="texto"
                  className="-ml-5 self-start"
                  cargando={intento === "varias"}
                >
                  Contrato para más de una sucursal
                </Boton>
                {guardar}
              </>
            }
            mapa={
              <MapaUbicacion
                inicial={
                  unica.latitud !== null && unica.longitud !== null
                    ? { latitud: unica.latitud, longitud: unica.longitud }
                    : null
                }
                busqueda={busqueda}
              />
            }
          />
        ) : (
          <div className="flex max-w-[44rem] flex-col gap-6">
            <ListaSucursales sucursales={d.sucursales} agregar />
            {guardar}
          </div>
        )}
      </Form>
    </PasoRegistro>
  );
}
