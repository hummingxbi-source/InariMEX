import { esquemaContactoEquipo } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { data, Form, redirect, useNavigation } from "react-router";
import { servicioDeEmpresa, servicioDeVerificacion } from "../../../server/dominios/empresa";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { CampoCelular } from "../../features/formularios/CampoCelular";
import { useValidacion } from "../../features/formularios/useValidacion";
import { AccionRegistro } from "../../features/registro-empresa/MarcoRegistro";
import { PasoRegistro } from "../../features/registro-empresa/PasoRegistro";
import {
  RESUMEN,
  useDesdeElResumen,
  vieneDelResumen,
} from "../../features/registro-empresa/resumen";
import type { Route } from "./+types/verificacion-contacto";
import {
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

// D-073 · Etapa 3, "Verificación": puesto y celular de quien registra. Van aquí y no en "Tu
// empresa" porque son de la persona. Sigue la INE (solo con correo personal) o "Revisa y envía".

export function meta(_: Route.MetaArgs) {
  return [{ title: "Tus datos de contacto · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
  try {
    const e = await servicioDeVerificacion(sesion, env).expediente(usuario.id);
    if (!e.editable) throw redirect("/empresa/verificacion", { headers: encabezados });
    return data(
      { valores: { puesto: e.empresa.puesto ?? "", celular: e.empresa.celular ?? "" } },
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
    const datos = validar(esquemaContactoEquipo, datosDeFormulario(await request.formData()));
    await servicioDeEmpresa(acceso.sesion, env).guardarContacto(acceso.usuario.id, datos);
    if (vieneDelResumen(request)) return redirect(RESUMEN, { headers: encabezados });
    const pide = await servicioDeVerificacion(acceso.sesion, env).pideIdentificacion();
    return redirect(
      pide ? "/empresa/verificacion/identificacion" : "/empresa/verificacion/revisar",
      { headers: encabezados },
    );
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function VerificacionContacto({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const alResumen = useDesdeElResumen();
  const { campo, formulario } = useValidacion(esquemaContactoEquipo, actionData);
  return (
    <PasoRegistro
      paso="contacto"
      pregunta="¿Cómo te contactamos?"
      ayuda="Por si hay que aclarar algo de tu revisión."
      regresar={alResumen ? { a: RESUMEN, texto: "Volver al resumen" } : "/empresa/verificacion"}
    >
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
        <AccionRegistro>
          <Boton type="submit" anchoCompleto cargando={enviando}>
            {alResumen ? "Guardar y volver al resumen" : "Guardar y seguir"}
          </Boton>
        </AccionRegistro>
      </Form>
    </PasoRegistro>
  );
}
