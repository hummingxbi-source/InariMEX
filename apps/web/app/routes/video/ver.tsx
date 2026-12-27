import { data } from "react-router";
import { servicioDeVideo } from "../../../server/dominios/plataforma";
import { NoEncontrado } from "../../../server/nucleo";
import { MarcoCuenta } from "../../features/cuenta/MarcoCuenta";
import { ReproductorDeVideo } from "../../features/video/ReproductorDeVideo";
import { encabezadosPrivados, idDeRuta } from "../admin/acceso.server";
import { entrarAMiCuenta, siYaNoHayCuenta } from "../cuenta/acceso.server";
import type { Route } from "./+types/ver";

// RF-35 y RF-41 · El video de una postulación (/video/:postulacion). Lo ven quien lo grabó y, desde
// "En revisión", la empresa de esa vacante: lo decide la base.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Video · InariMex" }, { name: "robots", content: "noindex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarAMiCuenta(request, env);
  try {
    const enlace = await servicioDeVideo(sesion, env).ver(idDeRuta(params));
    if (!enlace) throw new NoEncontrado();
    const rol = sesion.rol === "empresa" ? ("empresa" as const) : ("candidato" as const);
    return data({ rol, enlace }, { headers: encabezados });
  } catch (error) {
    siYaNoHayCuenta(error, request);
    if (error instanceof NoEncontrado) throw data(null, { status: 404, headers: encabezados });
    throw error;
  }
}

export default function VerVideo({ loaderData }: Route.ComponentProps) {
  const { rol, enlace } = loaderData;
  return (
    <MarcoCuenta rol={rol} titulo={rol === "candidato" ? "Tu video" : "Video de la postulación"}>
      <ReproductorDeVideo enlace={enlace} />
      <p className="text-ink-soft">
        {rol === "candidato"
          ? "Solo lo ve la empresa de esta vacante, cuando empieza a revisar tu postulación."
          : "Es solo para esta vacante. No lo grabes ni lo compartas."}
      </p>
    </MarcoCuenta>
  );
}
