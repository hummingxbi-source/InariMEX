import { clasesBoton } from "@inarimex/ui";
import { data, Link } from "react-router";
import { diasRestantes, servicioDeVacantes } from "../../../server/dominios/empresa";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NotaZorro } from "../../features/vacantes/NotaZorro";
import type { Route } from "./+types/vacante-publicada";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorDeCarga,
  idDeVacante,
} from "./acceso.server";

// Confirmación al publicar (docs/IDENTIDAD.md, sección 5: momento clave, zorro chico y tono sobrio).
// Si es la primera vacante de una empresa sin verificar, avisa que está en revisión (RN-20).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Vacante publicada · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  try {
    const v = await servicioDeVacantes(acceso.sesion, env).obtener(
      acceso.usuario.id,
      idDeVacante(params),
    );
    return data(
      {
        empresa: empresa.nombreComercial,
        titulo: v.titulo,
        estado: v.estado,
        dias: diasRestantes(v, new Date()),
      },
      { headers: acceso.encabezados },
    );
  } catch (error) {
    errorDeCarga(error, acceso.encabezados);
  }
}

export default function VacantePublicada({ loaderData }: Route.ComponentProps) {
  const { titulo, estado, dias } = loaderData;
  const enRevision = estado === "en_revision";
  return (
    <MarcoEmpresa empresa={loaderData.empresa}>
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium text-orange-texto">{titulo}</p>
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">
          {enRevision ? "Tu vacante está en revisión" : "Tu vacante ya está publicada"}
        </h1>
      </header>
      <NotaZorro>
        {enRevision
          ? "Como es la primera vacante de tu empresa, el equipo de InariMex la revisa antes de publicarla. Suele tardar menos de 4 horas hábiles y te aviso por correo."
          : `Los candidatos ya la pueden ver${dias ? ` durante ${dias} días` : ""}. Te aviso por correo cuando alguien se postule.`}
      </NotaZorro>
      <div className="flex flex-col gap-3">
        <Link to="/empresa" className={clasesBoton("principal", true)}>
          Ir a mis vacantes
        </Link>
        <Link to="/empresa/vacantes/nueva" className={clasesBoton("contorno", true)}>
          Publicar otra vacante
        </Link>
      </div>
    </MarcoEmpresa>
  );
}
