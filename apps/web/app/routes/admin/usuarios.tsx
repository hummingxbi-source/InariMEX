import { esquemaBuscarCuenta } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { data, Form, Link, useNavigation } from "react-router";
import { servicioDeCuentas } from "../../../server/dominios/plataforma";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { MarcoAdmin } from "../../features/admin/MarcoAdmin";
import { NOMBRE_CUENTA, NOMBRE_ROL } from "../../features/admin/textos";
import type { Route } from "./+types/usuarios";
import {
  encabezadosPrivados,
  entrarComoAdmin,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

// Cuentas de candidatos y de personas de una empresa (RF-81). Se busca por POST para que el nombre o
// el correo de alguien no quede en la dirección ni en los registros.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Cuentas · InariMex" }, { name: "robots", content: "noindex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarComoAdmin(request, env);
  try {
    const suspendidas = await servicioDeCuentas(sesion, env).suspendidas();
    const borrada = new URL(request.url).searchParams.get("hecho") === "borrada";
    return data({ suspendidas, borrada }, { headers: encabezados });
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
    const { buscar } = validar(esquemaBuscarCuenta, datosDeFormulario(await request.formData()));
    const encontradas = await servicioDeCuentas(acceso.sesion, env).buscar(buscar);
    return data({ encontradas }, { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

type Encontrada = {
  id: string;
  nombre: string | null;
  correo: string;
  rol: keyof typeof NOMBRE_ROL;
  estado: keyof typeof NOMBRE_CUENTA;
};

function Cuentas({ lista }: { lista: Encontrada[] }) {
  return (
    <ul className="flex flex-col divide-y divide-mist">
      {lista.map((c) => (
        <li key={c.id} className="py-2">
          <Link
            to={`/admin/usuarios/${c.id}`}
            className="inline-flex min-h-11 max-w-full items-center font-medium break-all text-sky-600 underline underline-offset-4"
          >
            {c.nombre ?? c.correo}
          </Link>
          <p className="text-sm break-words text-ink-soft">
            {[c.nombre && c.correo, NOMBRE_ROL[c.rol], NOMBRE_CUENTA[c.estado]]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </li>
      ))}
    </ul>
  );
}

export default function CuentasDeUsuarios({ loaderData, actionData }: Route.ComponentProps) {
  const { suspendidas, borrada } = loaderData;
  const buscando = useNavigation().formMethod === "POST";
  const encontradas = actionData && "encontradas" in actionData ? actionData.encontradas : null;
  const fallo = actionData && "error" in actionData ? actionData : null;
  return (
    <MarcoAdmin
      titulo="Cuentas"
      detalle="Candidatos y personas del equipo de una empresa."
      regresar={{ a: "/admin", texto: "Por revisar" }}
    >
      {borrada && !actionData && (
        <Aviso tono="exito">Borré la cuenta y sus datos, y le avisé a su correo.</Aviso>
      )}
      <section className="flex flex-col gap-4">
        {fallo?.error && !fallo.campos?.buscar && <Aviso tono="error">{fallo.error}</Aviso>}
        <Form method="post" role="search" noValidate className="flex flex-col gap-3">
          <Campo
            etiqueta="Nombre o correo"
            name="buscar"
            type="search"
            autoComplete="off"
            maxLength={120}
            error={fallo?.campos?.buscar}
          />
          <Boton type="submit" cargando={buscando}>
            Buscar
          </Boton>
        </Form>
        {encontradas &&
          (encontradas.length > 0 ? (
            <>
              <Cuentas lista={encontradas} />
              {encontradas.length === 50 && (
                <p className="text-ink-soft">
                  Solo muestro 50. Escribe más del nombre o del correo.
                </p>
              )}
            </>
          ) : (
            <p className="text-ink-soft">No encontré ninguna cuenta con ese nombre o correo.</p>
          ))}
      </section>

      {suspendidas.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-xl font-semibold">Suspendidas</h2>
          <Cuentas lista={suspendidas} />
        </section>
      )}
    </MarcoAdmin>
  );
}
