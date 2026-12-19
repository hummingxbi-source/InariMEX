import { esquemaPedirAcceso } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, IconoRegresar } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeEmpresa, servicioDeEquipo } from "../../../server/dominios/empresa";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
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
  return (
    <MarcoEmpresa empresa={aMedias ?? undefined}>
      <Link
        to={aMedias ? "/empresa/verificacion" : "/empresa/empezar"}
        className="inline-flex min-h-11 items-center gap-1.5 self-start text-sky-600 hover:underline"
      >
        <IconoRegresar tamano={18} />
        Regresar
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">Pide acceso a tu empresa</h1>
        <p className="text-ink-soft">
          Escribe su RFC. Quien administra la cuenta verá tu solicitud y decide si te acepta.
        </p>
      </header>
      {aMedias && (
        <Aviso tono="atencion" titulo="Vas a cambiar tu registro por esta solicitud">
          Lo que capturaste de {aMedias} se borra, porque cada cuenta tiene una sola empresa.
        </Aviso>
      )}
      <Form method="post" noValidate className="flex flex-col gap-6">
        {actionData?.error && !actionData.campos?.rfc && (
          <Aviso tono="error">{actionData.error}</Aviso>
        )}
        <Campo
          etiqueta="RFC de la empresa"
          name="rfc"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          maxLength={16}
          placeholder="Ej. ABC010203XY1"
          error={actionData?.campos?.rfc}
        />
        <Boton type="submit" anchoCompleto cargando={enviando}>
          Pedir acceso
        </Boton>
      </Form>
    </MarcoEmpresa>
  );
}
