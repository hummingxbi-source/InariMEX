import { esquemaLlaveDeBaja } from "@inarimex/esquemas";
import { Aviso, Boton } from "@inarimex/ui";
import { data, Form, Link, useNavigation } from "react-router";
import { darDeBaja } from "../../../server/dominios/plataforma";
import { MarcoAcceso } from "../../features/auth/MarcoAcceso";
import type { Route } from "./+types/baja";

// RF-62 · Baja con el enlace del correo, sin entrar a la cuenta. Abrirlo no cambia nada (hay correos
// que abren los enlaces solos); se apaga con el botón o con el "Cancelar suscripción" de Gmail.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Dejar de recibir correos · InariMex" }, { name: "robots", content: "noindex" }];
}

const SIN_GUARDAR = { "Cache-Control": "private, no-store" };
export const headers = () => SIN_GUARDAR;

export function loader({ params }: Route.LoaderArgs) {
  return { sirve: esquemaLlaveDeBaja.safeParse(params.llave).success };
}

/**
 * Sin `verificarOrigen` a propósito: el botón de Gmail y Outlook manda el POST desde sus servidores
 * (RFC 8058). La llave del enlace es el permiso y lo único que logra es apagar esos correos.
 */
export async function action({ params, context }: Route.ActionArgs) {
  const llave = esquemaLlaveDeBaja.safeParse(params.llave);
  const listo = llave.success && (await darDeBaja(context.cloudflare.env, llave.data));
  return data({ listo }, { status: listo ? 200 : 404, headers: SIN_GUARDAR });
}

export default function Baja({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const enlace =
    "inline-flex min-h-11 items-center text-sky-600 underline-offset-4 hover:underline";

  if (actionData?.listo) {
    return (
      <MarcoAcceso>
        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold">Listo, ya no te llegarán</h1>
          <p className="text-lg text-ink-soft">
            Los correos importantes de tu cuenta te siguen llegando.
          </p>
        </header>
        <Link to="/avisos/preferencias" className={enlace}>
          Cambiar mis avisos
        </Link>
      </MarcoAcceso>
    );
  }

  return (
    <MarcoAcceso>
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">¿Ya no quieres estos correos?</h1>
        <p className="text-lg text-ink-soft">
          Puedes volver a activarlos cuando quieras desde tu cuenta.
        </p>
      </header>
      {loaderData.sirve && !actionData ? (
        <Form method="post">
          <Boton type="submit" anchoCompleto cargando={enviando}>
            Dejar de recibirlos
          </Boton>
        </Form>
      ) : (
        <Aviso tono="error" titulo="Este enlace no sirve">
          Entra a tu cuenta para elegir qué correos quieres.
        </Aviso>
      )}
      <Link to="/avisos/preferencias" className={enlace}>
        Elegir qué correos recibo
      </Link>
    </MarcoAcceso>
  );
}
