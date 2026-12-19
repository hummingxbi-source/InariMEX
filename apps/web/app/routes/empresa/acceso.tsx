import { esquemaPedirAcceso } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { data, Form, redirect, useNavigation } from "react-router";
import { servicioDeEmpresa, servicioDeEquipo } from "../../../server/dominios/empresa";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { useValidacion } from "../../features/formularios/useValidacion";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import type { Route } from "./+types/acceso";
import { encabezadosPrivados, entrarComoEmpresa, errorConEncabezados } from "./acceso.server";

// RF-110, camino 5 · "Mi empresa ya está en InariMex": pide acceso con el RFC. Nunca se dice quién
// administra la cuenta.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Pide acceso a tu empresa · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
  const empresa = await servicioDeEmpresa(sesion, env).obtenerMia(usuario.id);
  // Con una empresa en marcha no hay nada que pedir.
  if (empresa && (empresa.estadoVerificacion !== "sin_datos" || empresa.rol !== "dueno")) {
    throw redirect("/empresa", { headers: encabezados });
  }
  return data({ aMedias: empresa?.nombreComercial ?? null }, { headers: encabezados });
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const { rfc } = validar(esquemaPedirAcceso, datosDeFormulario(await request.formData()));
    await servicioDeEquipo(acceso.sesion, env).pedirAcceso(acceso.usuario.id, rfc);
    return redirect("/empresa/empezar", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function PedirAcceso({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { aMedias } = loaderData;
  const { campo, formulario } = useValidacion(esquemaPedirAcceso, actionData);
  return (
    <MarcoEmpresa
      empresa={aMedias ?? undefined}
      titulo="Pide acceso a tu empresa"
      detalle="Escribe su RFC. Quien administra la cuenta verá tu solicitud y decide si te acepta."
      regresar={{ a: aMedias ? "/empresa/verificacion" : "/empresa/empezar", texto: "Regresar" }}
    >
      {aMedias && (
        <Aviso tono="atencion" titulo="Vas a cambiar tu registro por esta solicitud">
          Lo que capturaste de {aMedias} se borra, porque cada cuenta tiene una sola empresa.
        </Aviso>
      )}
      <Form method="post" {...formulario} className="flex flex-col gap-6">
        {actionData?.error && !actionData.campos?.rfc && (
          <Aviso tono="error">{actionData.error}</Aviso>
        )}
        <Campo
          etiqueta="RFC de la empresa"
          {...campo("rfc")}
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          maxLength={16}
          placeholder="Ej. ABC010203XY1"
        />
        <Boton type="submit" anchoCompleto cargando={enviando}>
          Pedir acceso
        </Boton>
      </Form>
    </MarcoEmpresa>
  );
}
