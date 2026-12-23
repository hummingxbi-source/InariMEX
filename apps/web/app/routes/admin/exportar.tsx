import { LISTAS, type Lista } from "@inarimex/esquemas";
import { Aviso, Boton } from "@inarimex/ui";
import { data, Form, Link } from "react-router";
import { MarcoAdmin } from "../../features/admin/MarcoAdmin";
import type { Route } from "./+types/exportar";
import { encabezadosPrivados, entrarComoAdmin } from "./acceso.server";

// Bajar las listas en CSV (RF-85). La de pagos se agrega cuando existan los pagos.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Exportar · InariMex" }, { name: "robots", content: "noindex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const { encabezados } = await entrarComoAdmin(request, context.cloudflare.env);
  const fallo = new URL(request.url).searchParams.has("error");
  return data({ fallo }, { headers: encabezados });
}

const TEXTOS: Record<Lista, { titulo: string; detalle: string }> = {
  candidatos: {
    titulo: "Candidatos",
    detalle: "Nombre, correo, sector, puesto que buscan, municipio y cuántas postulaciones llevan.",
  },
  empresas: {
    titulo: "Empresas",
    detalle: "Nombre, estado, plan, dueño con su correo, y cuántas sucursales y vacantes tienen.",
  },
  vacantes: {
    titulo: "Vacantes",
    detalle: "Título, empresa, estado, sueldo, fechas y cuántas postulaciones recibieron.",
  },
};

export default function Exportar({ loaderData }: Route.ComponentProps) {
  return (
    <MarcoAdmin
      titulo="Exportar"
      detalle="Baja una lista para abrirla en Excel."
      regresar={{ a: "/admin", texto: "Por revisar" }}
    >
      {loaderData.fallo && (
        <Aviso tono="error">No pude preparar el archivo. Inténtalo otra vez.</Aviso>
      )}
      <ul className="flex flex-col gap-3">
        {LISTAS.map((lista) => (
          <li
            key={lista}
            className="flex flex-col gap-4 rounded-tarjeta border border-mist bg-paper-2 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
          >
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-navy">{TEXTOS[lista].titulo}</h2>
              <p className="text-ink-soft">{TEXTOS[lista].detalle}</p>
            </div>
            <Form method="post" action={`/admin/exportar/${lista}`} reloadDocument>
              <Boton type="submit" variante="contorno" aria-label={`Bajar ${lista}`}>
                Bajar
              </Boton>
            </Form>
          </li>
        ))}
      </ul>
      <p className="text-ink-soft">
        {
          "Los archivos traen datos personales: guárdalos en un lugar seguro y bórralos cuando ya no los uses. Cada vez que bajas uno queda anotado en la "
        }
        <Link to="/admin/bitacora" className="text-sky-600 underline underline-offset-4">
          bitácora
        </Link>
        .
      </p>
    </MarcoAdmin>
  );
}
