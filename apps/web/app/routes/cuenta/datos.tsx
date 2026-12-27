import { Aviso, Boton, Campo } from "@inarimex/ui";
import { data, Form } from "react-router";
import { MarcoCuenta } from "../../features/cuenta/MarcoCuenta";
import { encabezadosPrivados } from "../admin/acceso.server";
import type { Route } from "./+types/datos";
import { entrarAMiCuenta } from "./acceso.server";

// RF-06 y RNF-40 · Descargar mis datos. El archivo lo entrega datos-archivo.ts.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Descargar mis datos · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const { sesion, encabezados } = await entrarAMiCuenta(request, context.cloudflare.env);
  const rol = sesion.rol === "empresa" ? ("empresa" as const) : ("candidato" as const);
  return data(
    { rol, error: new URL(request.url).searchParams.get("error") },
    { headers: encabezados },
  );
}

export default function DescargarDatos({ loaderData }: Route.ComponentProps) {
  const { rol, error } = loaderData;
  return (
    <MarcoCuenta rol={rol} titulo="Descargar mis datos" regresar="cuenta">
      <p className="text-lg text-ink-soft">
        {rol === "empresa"
          ? "Te preparo un archivo de texto con tu cuenta, tu lugar en la empresa y los reportes que hiciste."
          : "Te preparo un archivo de texto con tu cuenta, tu CV, tus postulaciones y tus entrevistas."}{" "}
        Guárdalo en un lugar seguro: trae tus datos personales.
      </p>
      {/* reloadDocument: el navegador guarda el archivo y la pantalla se queda como está. */}
      <Form
        method="post"
        action="/cuenta/datos/archivo"
        reloadDocument
        noValidate
        className="flex flex-col gap-5"
      >
        {error === "espera" && (
          <Aviso tono="error">Hiciste muchos intentos. Espera un minuto y vuelve a probar.</Aviso>
        )}
        {error === "fallo" && (
          <Aviso tono="error">No pude preparar el archivo. Inténtalo otra vez.</Aviso>
        )}
        <Campo
          etiqueta="Tu contraseña"
          name="contrasena"
          type="password"
          autoComplete="current-password"
          required
          error={error === "contrasena" ? "Esa no es tu contraseña. Vuelve a intentar" : undefined}
        />
        <Boton type="submit" anchoCompleto>
          Descargar mis datos
        </Boton>
      </Form>
    </MarcoCuenta>
  );
}
