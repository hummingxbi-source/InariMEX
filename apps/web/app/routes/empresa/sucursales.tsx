import { clasesBoton } from "@inarimex/ui";
import { data, Link, redirect } from "react-router";
import { servicioDeVerificacion } from "../../../server/dominios/empresa";
import { ListaSucursales } from "../../features/registro-empresa/ListaSucursales";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import type { Route } from "./+types/sucursales";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorDeCarga,
} from "./acceso.server";

// Sucursales de la empresa en el panel (D-076). El dueño las abre y, ya verificada la empresa,
// agrega otra; el encargado ve las suyas (RLS decide cuáles). El reclutador no tiene esta sección.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Sucursales · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  if (empresa.rol === "reclutador") throw redirect("/empresa", { headers: acceso.encabezados });
  try {
    const sucursales = await servicioDeVerificacion(acceso.sesion, env).misSucursales(
      acceso.usuario.id,
    );
    return data(
      {
        empresa: empresa.nombreComercial,
        esDueno: empresa.rol === "dueno",
        verificada: empresa.verificada,
        sucursales: sucursales.map((s) => ({
          id: s.id,
          nombreCorto: s.nombreCorto,
          domicilio: s.domicilio ?? "",
          municipio: s.municipio ?? "",
          cp: s.cp ?? "",
          estado: s.estadoVerificacion,
        })),
      },
      { headers: acceso.encabezados },
    );
  } catch (error) {
    errorDeCarga(error, acceso.encabezados);
  }
}

export default function Sucursales({ loaderData: d }: Route.ComponentProps) {
  const puedeAgregar = d.esDueno && d.verificada;
  return (
    <MarcoEmpresa
      titulo="Sucursales"
      ancho="amplio"
      detalle={
        d.esDueno
          ? "Cada vacante sale de una sucursal. Una nueva se revisa antes de publicar desde ahí."
          : "Las sucursales donde contratas. Los cambios los hace quien administra la cuenta."
      }
      accion={
        puedeAgregar ? (
          <Link to="/empresa/sucursales/nueva" className={clasesBoton("principal")}>
            Agregar sucursal
          </Link>
        ) : undefined
      }
    >
      <ListaSucursales
        sucursales={d.sucursales}
        agregar={false}
        mostrarEstado
        editable={d.esDueno}
        empresa={d.empresa}
      />
    </MarcoEmpresa>
  );
}
