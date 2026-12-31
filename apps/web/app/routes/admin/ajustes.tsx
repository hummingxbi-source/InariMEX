import { Aviso, Boton, Campo } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeAjustes } from "../../../server/dominios/plataforma";
import { datosDeFormulario, verificarOrigen } from "../../../server/nucleo";
import { GRUPOS_DE_AJUSTES } from "../../features/admin/ajustes";
import { MarcoAdmin } from "../../features/admin/MarcoAdmin";
import type { Route } from "./+types/ajustes";
import {
  encabezadosPrivados,
  entrarComoAdmin,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

// Los límites y plazos que se cambian sin programar (RF-55, D-179).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Ajustes · InariMex" }, { name: "robots", content: "noindex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarComoAdmin(request, env);
  try {
    const ajustes = await servicioDeAjustes(sesion, env).ver();
    const valores = Object.fromEntries(ajustes.map(({ clave, valor }) => [clave, valor]));
    const hecho = new URL(request.url).searchParams.get("hecho");
    return data({ valores, hecho }, { headers: encabezados });
  } catch (error) {
    return errorDeCarga(error);
  }
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoAdmin(request, env);
    encabezados = acceso.encabezados;
    const formulario = datosDeFormulario(await request.formData());
    const cambio = await servicioDeAjustes(acceso.sesion, env).cambiar(formulario);
    return redirect(`/admin/ajustes?hecho=${cambio ? "ajustes" : "nada"}`, {
      headers: encabezados,
    });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

const ENLACE = "text-sky-600 underline underline-offset-4";

export default function Ajustes({ loaderData, actionData }: Route.ComponentProps) {
  const { valores, hecho } = loaderData;
  const guardando = useNavigation().formMethod === "POST";
  const campos = actionData?.campos;
  const conErrores = Object.keys(campos ?? {}).length > 0;

  return (
    <MarcoAdmin
      titulo="Ajustes"
      detalle="Los límites y plazos de la app. Cambian enseguida, para todos."
      regresar={{ a: "/admin", texto: "Por revisar" }}
    >
      {hecho === "ajustes" && !actionData && <Aviso tono="exito">Guardé los ajustes.</Aviso>}
      {hecho === "nada" && !actionData && <Aviso tono="atencion">No cambiaste ninguno.</Aviso>}
      {actionData?.error && (
        <Aviso tono="error">
          {conErrores ? "No guardé nada. Corrige los campos marcados." : actionData.error}
        </Aviso>
      )}
      <Form
        key={JSON.stringify(valores)}
        method="post"
        noValidate
        className="flex flex-col items-start gap-8 [&>*]:w-full"
      >
        {GRUPOS_DE_AJUSTES.map(({ titulo, ajustes }) => (
          <fieldset key={titulo} className="flex flex-col gap-4">
            <legend className="mb-4 text-xl font-semibold text-navy">{titulo}</legend>
            <div className="grid gap-5 sm:grid-cols-2">
              {Object.entries(ajustes).map(([clave, { etiqueta, ayuda }]) => (
                <Campo
                  key={clave}
                  etiqueta={etiqueta}
                  ayuda={ayuda}
                  name={clave}
                  inputMode="decimal"
                  autoComplete="off"
                  defaultValue={valores[clave]}
                  error={campos?.[clave]}
                />
              ))}
            </div>
          </fieldset>
        ))}
        <Boton type="submit" cargando={guardando}>
          Guardar ajustes
        </Boton>
      </Form>
      <p className="text-ink-soft">
        Las metas se cambian en el{" "}
        <Link to="/admin/tablero" className={ENLACE}>
          tablero
        </Link>{" "}
        y lo que cuenta en el porcentaje, en{" "}
        <Link to="/admin/coincidencia" className={ENLACE}>
          Coincidencia
        </Link>
        . Cada cambio queda en la bitácora.
      </p>
    </MarcoAdmin>
  );
}
