import { esquemaAsignar } from "@inarimex/esquemas";
import { Aviso, Boton, IconoRegresar } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeEquipo } from "../../../server/dominios/empresa";
import { validar, verificarOrigen } from "../../../server/nucleo";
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
    <MarcoEmpresa empresa={d.empresa}>
      <Link
        to="/empresa/equipo"
        className="inline-flex min-h-11 items-center gap-1.5 self-start text-sky-600 hover:underline"
      >
        <IconoRegresar tamano={18} />
        Equipo
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold break-words text-navy sm:text-3xl">
          {persona.nombre}
        </h1>
        <p className="break-words text-ink-soft">{persona.correo}</p>
        {!d.esDueno && <p className="text-ink-soft">{NOMBRE_ROL[persona.rol]}</p>}
      </header>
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
      <details className="border-t border-mist pt-4">
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-orange-texto">
          Quitar del equipo
        </summary>
        <Form method="post" className="flex flex-col gap-3 pt-2">
          <p className="text-ink-soft">
            Deja de ver la empresa y a sus postulantes al instante. Sus vacantes se quedan.
          </p>
          <Boton
            type="submit"
            name="accion"
            value="quitar"
            variante="contorno"
            anchoCompleto
            cargando={accion === "quitar"}
          >
            Sí, quitar
          </Boton>
        </Form>
      </details>
    </MarcoEmpresa>
  );
}
