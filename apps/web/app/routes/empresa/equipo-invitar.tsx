import { esquemaInvitar } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { data, Form, redirect, useNavigation } from "react-router";
import { servicioDeEquipo } from "../../../server/dominios/empresa";
import { validar, verificarOrigen } from "../../../server/nucleo";
import { useValidacion } from "../../features/formularios/useValidacion";
import { RolYSucursales } from "../../features/registro-empresa/RolYSucursales";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import type { Route } from "./+types/equipo-invitar";
import {
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

// RF-104 · Invitar al equipo (camino 3). El dueño invita a cualquiera; el encargado, a reclutadores.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Invitar · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
  try {
    const { empresa, sucursales } = await servicioDeEquipo(sesion, env).ver(usuario.id);
    return data(
      {
        empresa: empresa.nombreComercial,
        esDueno: empresa.rol === "dueno",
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

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const formulario = await request.formData();
    const datos = validar(esquemaInvitar, {
      correo: formulario.get("correo"),
      rol: formulario.get("rol"),
      sucursales: formulario.getAll("sucursales"),
    });
    await servicioDeEquipo(acceso.sesion, env).invitar(acceso.usuario.id, datos);
    return redirect("/empresa/equipo?invitacion=lista", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function Invitar({ loaderData: d, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { campo, errores, formulario } = useValidacion(esquemaInvitar, actionData, {
    listas: ["sucursales"],
  });
  return (
    <MarcoEmpresa
      empresa={d.empresa}
      titulo="Invita a alguien"
      detalle="Entra directo a tu empresa. No le pedimos RFC ni identificación."
      regresar={{ a: "/empresa/equipo", texto: "Equipo" }}
    >
      <Form method="post" {...formulario} className="flex flex-col gap-6">
        {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
        <Campo
          etiqueta="Su correo"
          {...campo("correo")}
          type="email"
          inputMode="email"
          autoComplete="off"
          placeholder="Ej. nora@tuempresa.com"
          ayuda="Si ya usa ese correo para buscar empleo en InariMex, pídele el del trabajo."
        />
        <RolYSucursales
          roles={d.esDueno ? ["encargado", "reclutador", "dueno"] : ["reclutador"]}
          rolInicial={d.esDueno ? "encargado" : "reclutador"}
          sucursales={d.sucursales}
          variasALaVez={false}
          campos={errores}
        />
        <Boton type="submit" anchoCompleto cargando={enviando}>
          Crear invitación
        </Boton>
      </Form>
    </MarcoEmpresa>
  );
}
