import { esquemaPreferenciaAvisos } from "@inarimex/esquemas";
import { Aviso, Boton } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import {
  destinoTrasEntrar,
  reglasPlataforma,
  servicioDePreferencias,
} from "../../../server/dominios/plataforma";
import {
  autorizar,
  cookieDeCierre,
  datosDeFormulario,
  errorDeFormulario,
  NoAutenticado,
  obtenerSesion,
  Prohibido,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { OpcionesDeAvisos } from "../../features/avisos/OpcionesDeAvisos";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { encabezadosPrivados } from "../admin/acceso.server";
import type { Route } from "./+types/preferencias";

// RF-62 · Qué correos quiero recibir. La misma pantalla para candidato y empresa.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Mis avisos · InariMex" }];
}

export const headers = encabezadosPrivados;

const ENTRAR = "/entrar?siguiente=%2Favisos";

async function entrar(request: Request, env: object) {
  const { sesion, setCookie } = await obtenerSesion(request, env);
  const encabezados = new Headers({ "Cache-Control": "private, no-store" });
  if (setCookie) encabezados.append("Set-Cookie", setCookie);
  try {
    autorizar(sesion, reglasPlataforma.misAvisos);
    if (!sesion) throw new NoAutenticado();
  } catch (error) {
    if (error instanceof NoAutenticado) throw redirect(ENTRAR, { headers: encabezados });
    if (error instanceof Prohibido && sesion) {
      throw redirect(destinoTrasEntrar(sesion.rol), { headers: encabezados });
    }
    throw error;
  }
  return { servicio: servicioDePreferencias(sesion, env), encabezados };
}

/** La cookie sigue viva pero la cuenta ya no sirve: se cierra para no dar vueltas. */
function siYaNoHayCuenta(error: unknown) {
  if (error instanceof NoAutenticado) {
    throw redirect(ENTRAR, { headers: { "Set-Cookie": cookieDeCierre() } });
  }
}

export async function loader({ request, context }: Route.LoaderArgs) {
  const { servicio, encabezados } = await entrar(request, context.cloudflare.env);
  try {
    return data(await servicio.mia(), { headers: encabezados });
  } catch (error) {
    siYaNoHayCuenta(error);
    throw error;
  }
}

export async function action({ request, context }: Route.ActionArgs) {
  try {
    verificarOrigen(request);
  } catch (error) {
    return errorDeFormulario(error);
  }
  const { servicio, encabezados } = await entrar(request, context.cloudflare.env);
  try {
    const { frecuencia } = validar(
      esquemaPreferenciaAvisos,
      datosDeFormulario(await request.formData()),
    );
    await servicio.guardar(frecuencia);
    return data({ listo: true as const }, { headers: encabezados });
  } catch (error) {
    siYaNoHayCuenta(error);
    const respuesta = errorDeFormulario(error);
    return data(respuesta.data, { status: respuesta.init?.status ?? 500, headers: encabezados });
  }
}

const TITULO = "Mis avisos por correo";

export default function Preferencias({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { categoria, frecuencia } = loaderData;

  const formulario = (
    <Form method="post" className="flex flex-col gap-6">
      {actionData &&
        ("listo" in actionData ? (
          <Aviso tono="exito" role="status">
            Guardamos tu elección.
          </Aviso>
        ) : (
          <Aviso tono="error">{actionData.campos?.frecuencia ?? actionData.error}</Aviso>
        ))}
      <OpcionesDeAvisos categoria={categoria} frecuencia={frecuencia} />
      <Boton type="submit" anchoCompleto cargando={enviando}>
        Guardar
      </Boton>
    </Form>
  );

  if (categoria === "postulantes") {
    return (
      <MarcoEmpresa titulo={TITULO} regresar={{ a: "/empresa", texto: "Mi empresa" }}>
        {formulario}
      </MarcoEmpresa>
    );
  }
  return (
    <MarcoCandidato>
      <h1 className="text-2xl font-semibold text-navy sm:text-3xl">{TITULO}</h1>
      {formulario}
      <Link to="/candidato" className="text-sky-600 underline-offset-4 hover:underline">
        Volver a mi inicio
      </Link>
    </MarcoCandidato>
  );
}
