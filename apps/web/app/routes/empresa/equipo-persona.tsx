import { esquemaAsignar } from "@inarimex/esquemas";
import { Aviso, Boton } from "@inarimex/ui";
import { data, Form, redirect, useNavigation } from "react-router";
import { servicioDeEquipo } from "../../../server/dominios/empresa";
import { validar, verificarOrigen } from "../../../server/nucleo";
import { ConfirmarAccion } from "../../features/panel-empresa/ConfirmarAccion";
import { NOMBRE_ROL, RolYSucursales } from "../../features/registro-empresa/RolYSucursales";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import type { Route } from "./+types/equipo-persona";
import {
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
  idDeEquipo,
} from "./acceso.server";

// RF-104 · Cambiar lo que puede hacer alguien del equipo (dueño) o quitarlo (dueño; el encargado, a
// sus reclutadores).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Persona del equipo · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
  try {
    const { empresa, persona, sucursales } = await servicioDeEquipo(sesion, env).persona(
      usuario.id,
      idDeEquipo(params.id),
    );
    if (persona.soyYo) throw redirect("/empresa/equipo", { headers: encabezados });
    return data(
      {
        empresa: empresa.nombreComercial,
        esDueno: empresa.rol === "dueno",
        persona: {
          nombre: persona.nombre ?? persona.correo,
          correo: persona.correo,
          rol: persona.rol,
          sucursales: persona.sucursales,
        },
        sucursales: sucursales.map((s) => ({
          valor: s.id,
          texto: s.nombreCorto ?? empresa.nombreComercial,
        })),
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
    const id = idDeEquipo(params.id);
    const formulario = await request.formData();
    const servicio = servicioDeEquipo(acceso.sesion, env);
    if (formulario.get("accion") === "quitar") {
      await servicio.quitar(acceso.usuario.id, id);
    } else {
      const datos = validar(esquemaAsignar, {
        rol: formulario.get("rol"),
        sucursales: formulario.getAll("sucursales"),
      });
      await servicio.asignar(acceso.usuario.id, id, datos);
    }
    return redirect("/empresa/equipo", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function PersonaDelEquipo({ loaderData: d, actionData }: Route.ComponentProps) {
  const navegacion = useNavigation();
  const accion = navegacion.state === "submitting" ? navegacion.formData?.get("accion") : undefined;
  const campos: Record<string, string> = actionData?.campos ?? {};
  const { persona } = d;
  return (
    <MarcoEmpresa
      empresa={d.empresa}
      titulo={persona.nombre}
      detalle={
        <>
          <p className="break-words">{persona.correo}</p>
          {!d.esDueno && <p>{NOMBRE_ROL[persona.rol]}</p>}
        </>
      }
      regresar={{ a: "/empresa/equipo", texto: "Equipo" }}
    >
      {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
      {d.esDueno && (
        <Form method="post" noValidate className="flex flex-col gap-6">
          <RolYSucursales
            roles={["encargado", "reclutador", "dueno"]}
            rolInicial={persona.rol}
            sucursales={d.sucursales}
            elegidas={persona.sucursales}
            variasALaVez
            campos={campos}
          />
          <Boton
            type="submit"
            name="accion"
            value="guardar"
            anchoCompleto
            cargando={accion === "guardar"}
          >
            Guardar cambios
          </Boton>
        </Form>
      )}
      <section className="flex flex-col gap-3 border-t border-mist pt-6">
        <h2 className="font-semibold text-navy">Quitar del equipo</h2>
        <p className="text-pretty text-ink-soft">
          Deja de ver la empresa y a sus postulantes al instante. Sus vacantes se quedan.
        </p>
        <ConfirmarAccion
          boton={`Quitar a ${persona.nombre}`}
          titulo={`¿Quitar a ${persona.nombre} del equipo?`}
          confirmar="Sí, quitar"
          campos={{ accion: "quitar" }}
          enviando={accion === "quitar"}
        >
          Pierde el acceso al instante: ya no verá la empresa, sus vacantes ni a los postulantes.
          Para que regrese tendrías que invitarla otra vez.
        </ConfirmarAccion>
      </section>
    </MarcoEmpresa>
  );
}
