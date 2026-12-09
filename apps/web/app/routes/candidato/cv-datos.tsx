import { esquemaCvDatos, SECTORES, type Sector } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { useState } from "react";
import { data, Form, redirect, useNavigation } from "react-router";
import { calcularProgreso, servicioDeCv } from "../../../server/dominios/candidato";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { FotoCv } from "../../features/cv/FotoCv";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { PasoCv, rutaSiguiente } from "../../features/cv/PasoCv";
import { Seleccion } from "../../features/cv/Seleccion";
import { ejemplosDe, iniciales, NOMBRE_SECTOR } from "../../features/cv/textos";
import type { Route } from "./+types/cv-datos";
import {
  cvDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
  errorConEncabezados,
} from "./acceso.server";

// RF-10, paso 1 · Datos y foto (RF-11). Aquí se piden el celular y el municipio del candidato (RF-01).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Tus datos · Mi CV · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoCandidato(request, env);
  const cv = await cvDelCandidato(request, env, { usuario, sesion, encabezados });
  return data(
    {
      porcentaje: calcularProgreso(cv).porcentaje,
      pasosHechos: calcularProgreso(cv).pasos,
      fotoUrl: cv.tieneFoto ? `/candidato/cv/foto?v=${Date.now()}` : null,
      valores: {
        nombre: cv.nombre ?? "",
        correo: cv.correo ?? "",
        celular: cv.celular ?? "",
        municipio: cv.municipio ?? "",
        sector: cv.sector ?? "",
        puestoDeseado: cv.puestoDeseado ?? "",
      },
    },
    { headers: encabezados },
  );
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoCandidato(request, env);
    encabezados = acceso.encabezados;
    const datos = validar(esquemaCvDatos, datosDeFormulario(await request.formData()));
    await servicioDeCv(acceso.sesion, env).guardarDatos(acceso.usuario.id, datos);
    return redirect(rutaSiguiente("datos"), { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function CvDatos({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { valores } = loaderData;
  const campos = actionData?.campos ?? {};
  // El ejemplo del puesto cambia según el sector que elijas.
  const [sector, setSector] = useState<string>(valores.sector ?? "");
  const ejemplos = ejemplosDe(SECTORES.includes(sector as Sector) ? (sector as Sector) : null);

  return (
    <MarcoCandidato>
      <PasoCv
        paso="datos"
        porcentaje={loaderData.porcentaje}
        pasosHechos={loaderData.pasosHechos}
        descripcion="Así te van a contactar las empresas a las que te postules."
      >
        <FotoCv fotoUrl={loaderData.fotoUrl} iniciales={iniciales(valores.nombre)} />
        <Form method="post" noValidate className="flex flex-col gap-5">
          {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
          <Campo
            etiqueta="Nombre completo"
            name="nombre"
            autoComplete="name"
            required
            maxLength={120}
            defaultValue={valores.nombre}
            error={campos.nombre}
          />
          <Campo
            etiqueta="Correo"
            name="correo"
            type="email"
            value={valores.correo}
            readOnly
            className="[&_input]:border-transparent [&_input]:bg-sky-100 [&_input]:text-ink-soft"
            ayuda="Es el correo de tu cuenta."
          />
          <Campo
            etiqueta="Celular"
            name="celular"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            required
            placeholder="Ej. 55 1234 5678"
            defaultValue={valores.celular}
            ayuda="A 10 dígitos. Solo lo ven las empresas a las que te postules."
            error={campos.celular}
          />
          <Campo
            etiqueta="Municipio o alcaldía donde vives"
            name="municipio"
            autoComplete="address-level2"
            required
            maxLength={120}
            placeholder="Ej. Metepec"
            defaultValue={valores.municipio}
            error={campos.municipio}
          />
          <Seleccion
            etiqueta="Sector"
            name="sector"
            required
            defaultValue={valores.sector}
            onChange={(evento) => setSector(evento.currentTarget.value)}
            opciones={SECTORES.map((s) => ({ valor: s, texto: NOMBRE_SECTOR[s] }))}
            error={campos.sector}
          />
          <Campo
            etiqueta="Puesto que buscas"
            name="puestoDeseado"
            required
            maxLength={120}
            placeholder={ejemplos.puesto}
            defaultValue={valores.puestoDeseado}
            error={campos.puestoDeseado}
          />
          <Boton type="submit" anchoCompleto cargando={enviando}>
            Guardar y seguir
          </Boton>
        </Form>
      </PasoCv>
    </MarcoCandidato>
  );
}
