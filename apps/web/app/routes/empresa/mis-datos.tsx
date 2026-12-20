import { esquemaContactoEquipo } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { data, Form, redirect, useNavigation } from "react-router";
import { servicioDeEmpresa } from "../../../server/dominios/empresa";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { CampoCelular } from "../../features/formularios/CampoCelular";
import { useValidacion } from "../../features/formularios/useValidacion";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import type { Route } from "./+types/mis-datos";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
} from "./acceso.server";

// "Tus datos" (D-076): puesto y celular de quien usa la cuenta, con cualquier rol. Antes vivían en
// el perfil de la empresa; son de la persona, no de la empresa (D-073).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Tus datos · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  return data(
    {
      guardado: new URL(request.url).searchParams.get("datos") === "guardado",
      valores: { puesto: empresa.puesto ?? "", celular: empresa.celular ?? "" },
    },
    { headers: acceso.encabezados },
  );
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const datos = validar(esquemaContactoEquipo, datosDeFormulario(await request.formData()));
    await servicioDeEmpresa(acceso.sesion, env).guardarContacto(acceso.usuario.id, datos);
    return redirect("/empresa/mis-datos?datos=guardado", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function MisDatos({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { campo, formulario } = useValidacion(esquemaContactoEquipo, actionData);
  return (
    <MarcoEmpresa
      titulo="Tus datos"
      detalle="Solo los ven tu empresa y el equipo de InariMex. Los candidatos no ven tu celular."
    >
      {loaderData.guardado && (
        <p className="text-ink-soft" role="status">
          Guardé tus datos.
        </p>
      )}
      <Form method="post" {...formulario} className="flex flex-col gap-6">
        {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
        <Campo
          {...campo("puesto")}
          etiqueta="Tu puesto"
          autoComplete="organization-title"
          placeholder="Ej. Coordinadora de recursos humanos"
          defaultValue={loaderData.valores.puesto}
        />
        <CampoCelular
          {...campo("celular")}
          etiqueta="Tu celular"
          defaultValue={loaderData.valores.celular}
        />
        <Boton type="submit" anchoCompleto cargando={enviando}>
          Guardar cambios
        </Boton>
      </Form>
    </MarcoEmpresa>
  );
}
