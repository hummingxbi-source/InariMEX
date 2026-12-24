import { CLAVES_PESO, type ClavePeso, esquemaPesos } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { useState } from "react";
import { data, Form, redirect, useNavigation } from "react-router";
import { repositorioDeCoincidencia } from "../../../server/dominios/plataforma";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { MarcoAdmin } from "../../features/admin/MarcoAdmin";
import type { Route } from "./+types/coincidencia";
import {
  encabezadosPrivados,
  entrarComoAdmin,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

// Cuánto cuenta cada cosa en el porcentaje de coincidencia (RF-34, D-108).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Coincidencia · InariMex" }, { name: "robots", content: "noindex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarComoAdmin(request, env);
  try {
    const pesos = await repositorioDeCoincidencia(sesion, env).ver();
    const guardados = new URL(request.url).searchParams.get("hecho") === "pesos";
    return data({ pesos, guardados }, { headers: encabezados });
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
    const pesos = validar(esquemaPesos, datosDeFormulario(await request.formData()));
    await repositorioDeCoincidencia(acceso.sesion, env).poner(pesos);
    return redirect("/admin/coincidencia?hecho=pesos", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

const TEXTOS: Record<ClavePeso, { etiqueta: string; ayuda: string }> = {
  zona: { etiqueta: "Zona", ayuda: "Completo en el mismo municipio; la mitad en otro." },
  turno: { etiqueta: "Turno", ayuda: "Completo si es el que busca; la mitad si es mixto." },
  sueldo: { etiqueta: "Sueldo", ayuda: "Baja si espera más de lo que paga la vacante." },
  habilidades: {
    etiqueta: "Habilidades y certificaciones",
    ayuda: "Según cuántas tiene de las que piden.",
  },
  experiencia: { etiqueta: "Experiencia", ayuda: "Según el tiempo que piden." },
  escolaridad: { etiqueta: "Escolaridad", ayuda: "Cuenta si llega a la que piden." },
};

export default function Coincidencia({ loaderData, actionData }: Route.ComponentProps) {
  const { pesos, guardados } = loaderData;
  const [escritos, setEscritos] = useState<Partial<Record<ClavePeso, string>>>({});
  const guardando = useNavigation().formMethod === "POST";
  const valor = (clave: ClavePeso) => escritos[clave] ?? String(pesos[clave]);
  const suma = CLAVES_PESO.reduce((total, clave) => total + (Number(valor(clave)) || 0), 0);
  const campos = actionData?.campos;
  const errorGeneral = actionData?.error && Object.keys(campos ?? {}).length === 0;

  return (
    <MarcoAdmin
      titulo="Coincidencia"
      detalle="Cuánto cuenta cada cosa en el porcentaje entre una persona y una vacante."
      regresar={{ a: "/admin", texto: "Por revisar" }}
    >
      {guardados && !actionData && <Aviso tono="exito">Guardé los pesos.</Aviso>}
      <Aviso tono="atencion" titulo="Antes de cambiarlos">
        Por ahora solo cambian el porcentaje que ve la empresa en las postulaciones nuevas. El de
        "Vacantes para ti" sigue con los pesos de inicio, así que pueden no coincidir.
      </Aviso>
      <Form method="post" noValidate className="flex flex-col items-start gap-5 [&>*]:w-full">
        {errorGeneral && <Aviso tono="error">{actionData.error}</Aviso>}
        <div className="grid gap-5 sm:grid-cols-2">
          {CLAVES_PESO.map((clave) => (
            <Campo
              key={clave}
              etiqueta={TEXTOS[clave].etiqueta}
              ayuda={TEXTOS[clave].ayuda}
              name={clave}
              inputMode="numeric"
              autoComplete="off"
              value={valor(clave)}
              onChange={(e) => setEscritos({ ...escritos, [clave]: e.target.value })}
              error={campos?.[clave]}
            />
          ))}
        </div>
        <p role="status" className="font-semibold text-navy tabular-nums">
          {suma === 100 ? "Suman 100." : `Suman ${suma}. Deben sumar 100.`}
        </p>
        <Boton type="submit" cargando={guardando}>
          Guardar pesos
        </Boton>
      </Form>
      <p className="text-ink-soft">
        El sector no lleva peso: si es distinto, la coincidencia es 0. Las postulaciones que ya
        existen conservan su porcentaje.
      </p>
    </MarcoAdmin>
  );
}
