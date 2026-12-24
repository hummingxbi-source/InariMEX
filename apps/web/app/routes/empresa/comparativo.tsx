import { data, redirect } from "react-router";
import { describirTiempoRespuesta, servicioDeEstadisticas } from "../../../server/dominios/empresa";
import { ComparativoSucursales } from "../../features/vacantes/ComparativoSucursales";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NotaZorro } from "../../features/vacantes/NotaZorro";
import type { Route } from "./+types/comparativo";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorDeCarga,
} from "./acceso.server";

// Comparativo entre sucursales (EMPRESA-CIERRE 4.5, EMPRESA-REGISTRO 4). Solo el dueño lo ve: a
// quien atiende una sucursal no le sirve comparar con otras. Son conteos, nunca datos de personas.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Comparativo de sucursales · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  // Pantalla solo del dueño: a los demás los regresa a su inicio, como las de RFC y facturas.
  if (empresa.rol !== "dueno") throw redirect("/empresa", { headers: acceso.encabezados });
  try {
    const filas = await servicioDeEstadisticas(acceso.sesion, env).comparativoSucursales();
    return data(
      {
        empresa: empresa.nombreComercial,
        sucursales: filas.map((s) => ({
          sucursalId: s.sucursalId,
          nombre: s.nombreCorto ?? s.municipio ?? "Tu sucursal",
          municipio: s.municipio,
          vacantesActivas: s.vacantesActivas,
          postulaciones: s.postulaciones,
          contratados: s.contratados,
          tiempoRespuesta: describirTiempoRespuesta(s.minutosPrimeraRespuesta),
        })),
      },
      { headers: acceso.encabezados },
    );
  } catch (error) {
    errorDeCarga(error, acceso.encabezados);
  }
}

export default function Comparativo({ loaderData }: Route.ComponentProps) {
  const { sucursales } = loaderData;
  return (
    <MarcoEmpresa
      empresa={loaderData.empresa}
      titulo="Comparativo de sucursales"
      detalle="Cómo va cada sucursal de tu organización."
      regresar={{ a: "/empresa", texto: "Inicio" }}
    >
      {sucursales.length <= 1 ? (
        <NotaZorro>
          Cuando tengas más de una sucursal, aquí las comparo: cuántas vacantes tiene cada una,
          cuánta gente se postula y qué tan rápido respondes.
        </NotaZorro>
      ) : (
        <ComparativoSucursales sucursales={sucursales} />
      )}
    </MarcoEmpresa>
  );
}
