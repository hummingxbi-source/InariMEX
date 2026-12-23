import { esquemaContactoEquipo } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { type ReactNode, useState } from "react";
import { data, Form, redirect, useNavigation } from "react-router";
import { servicioDeEmpresa } from "../../../server/dominios/empresa";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { CampoCelular } from "../../features/formularios/CampoCelular";
import { useValidacion } from "../../features/formularios/useValidacion";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import type { Route } from "./+types/mis-datos";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
} from "./acceso.server";

// "Tus datos" (D-076): puesto y celular de quien usa la cuenta, con cualquier rol. Antes vivían en
// el perfil de la empresa; son de la persona, no de la empresa (D-073).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Tus datos · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  return data(
    {
      guardado: new URL(request.url).searchParams.get("datos") === "guardado",
      valores: { puesto: empresa.puesto ?? "", celular: empresa.celular ?? "" },
    },
    { headers: acceso.encabezados },
  );
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const datos = validar(esquemaContactoEquipo, datosDeFormulario(await request.formData()));
    await servicioDeEmpresa(acceso.sesion, env).guardarContacto(acceso.usuario.id, datos);
    return redirect("/empresa/mis-datos?datos=guardado", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function MisDatos({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { campo, formulario } = useValidacion(esquemaContactoEquipo, actionData);
  const { puesto, celular } = loaderData.valores;
  // Se ven en solo lectura; para cambiarlos se pide a propósito (R-36). Sin datos, o si el
  // servidor regresó un error, el formulario ya viene abierto.
  const [editando, setEditando] = useState(!puesto || !celular || Boolean(actionData));
  return (
    <MarcoEmpresa
      titulo="Tus datos"
      detalle="Solo los ven tu empresa y el equipo de InariMex. Los candidatos no ven tu celular."
    >
      {loaderData.guardado && !editando && (
        <p className="text-ink-soft" role="status">
          Guardé tus datos.
        </p>
      )}
      {editando ? (
        <Form method="post" {...formulario} className="flex flex-col gap-6">
          {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
          <Campo
            {...campo("puesto")}
            etiqueta="Tu puesto"
            autoComplete="organization-title"
            placeholder="Ej. Coordinadora de recursos humanos"
            defaultValue={puesto}
          />
          <CampoCelular {...campo("celular")} etiqueta="Tu celular" defaultValue={celular} />
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            {puesto && celular && (
              <Boton variante="contorno" onClick={() => setEditando(false)}>
                Cancelar
              </Boton>
            )}
            <Boton type="submit" cargando={enviando}>
              Guardar cambios
            </Boton>
          </div>
        </Form>
      ) : (
        <div className="flex flex-col gap-6">
          <dl className="flex flex-col divide-y divide-mist rounded-tarjeta border border-mist bg-paper">
            <Dato nombre="Tu puesto">{puesto}</Dato>
            <Dato nombre="Tu celular">
              <span className="tabular-nums">{formatoCelular(celular)}</span>
            </Dato>
          </dl>
          <Boton variante="contorno" className="self-start" onClick={() => setEditando(true)}>
            Cambiar mis datos
          </Boton>
        </div>
      )}
    </MarcoEmpresa>
  );
}

/** Un dato guardado, en gris: se lee, no se edita. */
function Dato({ nombre, children }: { nombre: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 px-4 py-3">
      <dt className="text-sm text-ink-muted">{nombre}</dt>
      <dd className="text-ink-soft">{children}</dd>
    </div>
  );
}

const formatoCelular = (c: string) =>
  c.length === 10 ? `${c.slice(0, 2)} ${c.slice(2, 6)} ${c.slice(6)}` : c;
