import { camposValidos, esquemaCvDatos, SECTORES } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { data, Form, redirect, useNavigation } from "react-router";
import { calcularProgreso, servicioDeCv } from "../../../server/dominios/candidato";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { EstadoBorrador } from "../../features/cv/EstadoBorrador";
import { FotoCv } from "../../features/cv/FotoCv";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { PasoCv, rutaSiguiente } from "../../features/cv/PasoCv";
import { Seleccion } from "../../features/cv/Seleccion";
import { iniciales, NOMBRE_SECTOR } from "../../features/cv/textos";
import { useBorrador } from "../../features/cv/useBorrador";
import type { Route } from "./+types/cv-datos";
import {
  claveDeBorrador,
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
  const cv = await servicioDeCv(sesion, env).obtener(usuario.id);
  return data(
    {
      porcentaje: calcularProgreso(cv).porcentaje,
      claveBorrador: await claveDeBorrador(usuario.id, "datos"),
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
    const formulario = datosDeFormulario(await request.formData());
    const servicio = servicioDeCv(acceso.sesion, env);
    if (formulario.intencion === "autoguardar") {
      // RF-10: al salir de cada campo se guardan solo los campos válidos.
      await servicio.guardarDatosParcial(
        acceso.usuario.id,
        camposValidos(esquemaCvDatos, formulario),
      );
      return data({ ok: true as const }, { headers: encabezados });
    }
    const datos = validar(esquemaCvDatos, formulario);
    await servicio.guardarDatos(acceso.usuario.id, datos);
    return redirect(rutaSiguiente("datos"), { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function CvDatos({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { valores } = loaderData;
  const campos = (actionData && "campos" in actionData && actionData.campos) || {};
  const error = actionData && "error" in actionData ? actionData.error : undefined;
  const borrador = useBorrador({ clave: loaderData.claveBorrador, modo: "autoguardar" });

  return (
    <MarcoCandidato>
      <PasoCv
        paso="datos"
        porcentaje={loaderData.porcentaje}
        descripcion="Así te van a contactar las empresas a las que te postules."
      >
        <FotoCv fotoUrl={loaderData.fotoUrl} iniciales={iniciales(valores.nombre)} />
        <Form method="post" noValidate className="flex flex-col gap-5" {...borrador.props}>
          {error && <Aviso tono="error">{error}</Aviso>}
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
            placeholder="55 1234 5678"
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
            placeholder="Por ejemplo: Metepec"
            defaultValue={valores.municipio}
            error={campos.municipio}
          />
          <Seleccion
            etiqueta="Sector"
            name="sector"
            required
            defaultValue={valores.sector}
            opciones={SECTORES.map((s) => ({ valor: s, texto: NOMBRE_SECTOR[s] }))}
            error={campos.sector}
          />
          <Campo
            etiqueta="Puesto que buscas"
            name="puestoDeseado"
            required
            maxLength={120}
            placeholder="Por ejemplo: Enfermera general"
            defaultValue={valores.puestoDeseado}
            error={campos.puestoDeseado}
          />
          <div className="flex flex-col gap-2">
            <EstadoBorrador estado={borrador.estado} />
            <Boton type="submit" anchoCompleto cargando={enviando}>
              Guardar y seguir
            </Boton>
          </div>
        </Form>
      </PasoCv>
    </MarcoCandidato>
  );
}
