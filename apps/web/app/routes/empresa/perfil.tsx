import { esquemaPerfilEmpresa, SECTORES, TIPOS_EMPRESA } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { useState } from "react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeEmpresa, servicioDeVerificacion } from "../../../server/dominios/empresa";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { Chips, Seleccion } from "../../features/cv/Seleccion";
import { PasoRegistro } from "../../features/registro-empresa/PasoRegistro";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NOMBRE_SECTOR, NOMBRE_TIPO_EMPRESA } from "../../features/vacantes/textos";
import type { Route } from "./+types/perfil";
import { encabezadosPrivados, entrarComoEmpresa, errorConEncabezados } from "./acceso.server";

// RF-02 · Perfil de la empresa. La primera vez que entra una cuenta de empresa llega aquí
// después de decir para cuántos locales contrata (/empresa/empezar). Después sirve para editarlo.

export function meta({ data }: Route.MetaArgs) {
  return [{ title: `${data?.primeraVez ? "Tu empresa" : "Perfil de tu empresa"} · InariMex` }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
  const empresa = await servicioDeEmpresa(sesion, env).obtenerMia(usuario.id);
  const locales = new URL(request.url).searchParams.get("locales");
  if (!empresa && locales !== "uno" && locales !== "varios") {
    throw redirect("/empresa/empezar", { headers: encabezados });
  }
  return data(
    {
      varios: locales === "varios",
      esDueno: empresa?.rol === "dueno",
      primeraVez: !empresa,
      valores: {
        nombreComercial: empresa?.nombreComercial ?? "",
        tipo: empresa?.tipo ?? "",
        sector: empresa?.sector ?? "",
        municipio: empresa?.municipio ?? "",
        descripcion: empresa?.descripcion ?? "",
        puesto: empresa?.puesto ?? "",
        celular: empresa?.celular ?? "",
      },
      nombreEmpresa: empresa?.nombreComercial ?? null,
    },
    { headers: encabezados },
  );
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const datos = validar(esquemaPerfilEmpresa, datosDeFormulario(await request.formData()));
    const { creada } = await servicioDeEmpresa(acceso.sesion, env).guardarPerfil(
      acceso.usuario.id,
      datos,
    );
    if (!creada) return redirect("/empresa?perfil=guardado", { headers: encabezados });
    // Con varios locales sigue el primero; con uno, todo se completa en verificación.
    if (new URL(request.url).searchParams.get("locales") === "varios") {
      const { locales } = await servicioDeVerificacion(acceso.sesion, env).expediente(
        acceso.usuario.id,
      );
      if (locales[0])
        return redirect(`/empresa/locales/${locales[0].id}`, { headers: encabezados });
    }
    return redirect("/empresa/verificacion", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function PerfilEmpresa({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { valores, primeraVez, varios } = loaderData;
  const campos = actionData?.campos ?? {};
  const [descripcion, setDescripcion] = useState(valores.descripcion);

  return (
    <MarcoEmpresa empresa={loaderData.nombreEmpresa ?? undefined}>
      {primeraVez ? (
        <PasoRegistro
          paso="empresa"
          regresar="/empresa/empezar"
          descripcion={
            varios
              ? "Empieza por los datos generales. Después agregas cada local."
              : "Así te verán los candidatos."
          }
        />
      ) : (
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-navy sm:text-3xl">Perfil de tu empresa</h1>
          <p className="text-ink-soft">Así te presentas con los candidatos.</p>
          {loaderData.esDueno && (
            <Link
              to="/empresa/verificacion"
              className="inline-flex min-h-11 items-center self-start text-sky-600 underline-offset-4 hover:underline"
            >
              Ver datos fiscales y locales
            </Link>
          )}
        </header>
      )}

      <Form method="post" noValidate className="flex flex-col gap-6">
        {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}

        <Campo
          etiqueta={varios ? "Nombre general de la empresa" : "Nombre comercial"}
          name="nombreComercial"
          autoComplete="organization"
          placeholder={varios ? "Ej. Hospital Jardín" : "Ej. Clínica Santa Lucía"}
          ayuda={varios ? "El que comparten todos tus locales, sin la sede." : undefined}
          defaultValue={valores.nombreComercial}
          error={campos.nombreComercial}
        />
        <Seleccion
          etiqueta="Tipo de empresa"
          name="tipo"
          defaultValue={valores.tipo}
          opciones={TIPOS_EMPRESA.map((t) => ({ valor: t, texto: NOMBRE_TIPO_EMPRESA[t] }))}
          error={campos.tipo}
        />
        <Chips
          leyenda="Sector principal"
          nombre="sector"
          tipo="radio"
          opciones={SECTORES.map((s) => ({ valor: s, texto: NOMBRE_SECTOR[s] }))}
          marcadas={[valores.sector]}
          error={campos.sector}
        />
        <Campo
          etiqueta="Municipio o alcaldía"
          name="municipio"
          placeholder="Ej. Metepec"
          defaultValue={valores.municipio}
          error={campos.municipio}
        />

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-ink-soft">Sobre tu empresa (opcional)</span>
          <textarea
            name="descripcion"
            rows={3}
            maxLength={600}
            value={descripcion}
            onChange={(e) => setDescripcion(e.currentTarget.value)}
            placeholder="Ej. Clínica con urgencias y consulta externa. Equipo de 40 personas."
            aria-describedby="descripcion-cuenta"
            className="rounded-campo border border-mist bg-paper-2 px-4 py-3 text-base text-navy placeholder:text-sky-600 placeholder:italic focus:border-navy focus:outline-none focus:ring-3 focus:ring-sky-200"
          />
          <span id="descripcion-cuenta" className="self-end text-sm text-ink-muted tabular-nums">
            {descripcion.length}/600
          </span>
          {campos.descripcion && (
            <span className="text-sm font-semibold text-orange-texto">{campos.descripcion}</span>
          )}
        </label>

        <fieldset className="flex flex-col gap-4 border-t border-mist pt-6">
          <legend className="sr-only">Tus datos de contacto</legend>
          <p className="text-sm text-ink-muted">
            Tus datos de contacto solo los ve tu empresa y el equipo de InariMex.
          </p>
          <Campo
            etiqueta="Tu puesto"
            name="puesto"
            autoComplete="organization-title"
            placeholder="Ej. Coordinadora de recursos humanos"
            defaultValue={valores.puesto}
            error={campos.puesto}
          />
          <Campo
            etiqueta="Tu celular"
            name="celular"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="Ej. 55 1234 5678"
            defaultValue={valores.celular}
            error={campos.celular}
          />
        </fieldset>

        <Boton type="submit" anchoCompleto cargando={enviando}>
          {primeraVez ? "Guardar y continuar" : "Guardar cambios"}
        </Boton>
      </Form>
    </MarcoEmpresa>
  );
}
