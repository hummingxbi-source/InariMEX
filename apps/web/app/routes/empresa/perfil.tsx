import {
  esquemaContactoEquipo,
  esquemaPerfilEmpresa,
  SECTORES,
  TIPOS_EMPRESA,
} from "@inarimex/esquemas";
import { Aviso, Boton, Campo, unir } from "@inarimex/ui";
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
// después de decir para cuántas sucursales contrata (/empresa/empezar). Después sirve para editarlo.

export function meta({ data }: Route.MetaArgs) {
  return [{ title: `${data?.primeraVez ? "Tu empresa" : "Perfil de tu empresa"} · InariMex` }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
  const empresa = await servicioDeEmpresa(sesion, env).obtenerMia(usuario.id);
  const cuantas = new URL(request.url).searchParams.get("sucursales");
  if (!empresa && cuantas !== "una" && cuantas !== "varias") {
    throw redirect("/empresa/empezar", { headers: encabezados });
  }
  return data(
    {
      varias: cuantas === "varias",
      esDueno: empresa?.rol === "dueno",
      conEquipo: empresa?.rol === "dueno" || empresa?.rol === "encargado",
      primeraVez: !empresa,
      conIdentificacion: empresa
        ? false
        : await servicioDeVerificacion(sesion, env).pideIdentificacion(),
      valores: {
        nombreComercial: empresa?.nombreComercial ?? "",
        tipo: empresa?.tipo ?? "",
        sector: empresa?.sector ?? "",
        municipio: empresa?.municipio ?? "",
        descripcion: empresa?.descripcion ?? "",
        marca: empresa?.marca ?? "",
        sede: empresa?.sede ?? "",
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
    const formulario = datosDeFormulario(await request.formData());
    // Encargado y reclutador solo ven sus datos de contacto. Si un dueño mandara este formulario
    // corto, también cambiaría solo su contacto.
    if (!("nombreComercial" in formulario)) {
      await servicioDeEmpresa(acceso.sesion, env).guardarContacto(
        acceso.usuario.id,
        validar(esquemaContactoEquipo, formulario),
      );
      return redirect("/empresa?perfil=guardado", { headers: encabezados });
    }
    const datos = validar(esquemaPerfilEmpresa, formulario);
    const { creada } = await servicioDeEmpresa(acceso.sesion, env).guardarPerfil(
      acceso.usuario.id,
      datos,
    );
    if (!creada) return redirect("/empresa?perfil=guardado", { headers: encabezados });
    // Con varias sucursales sigue la primera; con una, todo se completa en verificación.
    if (new URL(request.url).searchParams.get("sucursales") === "varias") {
      const { sucursales } = await servicioDeVerificacion(acceso.sesion, env).expediente(
        acceso.usuario.id,
      );
      if (sucursales[0]) {
        return redirect(`/empresa/sucursales/${sucursales[0].id}`, { headers: encabezados });
      }
    }
    return redirect("/empresa/verificacion", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

const ENLACE = "inline-flex min-h-11 items-center text-sky-600 underline-offset-4 hover:underline";

export default function PerfilEmpresa({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { valores, primeraVez, varias } = loaderData;
  const soloContacto = !primeraVez && !loaderData.esDueno;
  const campos = actionData?.campos ?? {};
  const [descripcion, setDescripcion] = useState(valores.descripcion);

  return (
    <MarcoEmpresa empresa={loaderData.nombreEmpresa ?? undefined}>
      {primeraVez ? (
        <PasoRegistro
          paso="empresa"
          regresar="/empresa/empezar"
          conIdentificacion={loaderData.conIdentificacion}
          descripcion={
            varias
              ? "Empieza por los datos generales. Después agregas cada sucursal."
              : "Así te verán los candidatos."
          }
        />
      ) : (
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-navy sm:text-3xl">
            {soloContacto ? "Tus datos" : "Perfil de tu empresa"}
          </h1>
          <p className="text-ink-soft">
            {soloContacto
              ? "Los demás datos los cambia quien administra la cuenta."
              : "Así te presentas con los candidatos."}
          </p>
          <nav aria-label="Mi empresa" className="flex flex-wrap gap-x-5">
            {loaderData.esDueno && (
              <Link to="/empresa/verificacion" className={ENLACE}>
                Datos fiscales y sucursales
              </Link>
            )}
            {loaderData.conEquipo && (
              <Link to="/empresa/equipo" className={ENLACE}>
                Equipo
              </Link>
            )}
          </nav>
        </header>
      )}

      <Form method="post" noValidate className="flex flex-col gap-6">
        {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}

        {!soloContacto && (
          <>
            <Campo
              etiqueta={varias ? "Nombre general de la empresa" : "Nombre comercial"}
              name="nombreComercial"
              autoComplete="organization"
              placeholder={varias ? "Ej. Hospital Jardín" : "Ej. Clínica Santa Lucía"}
              ayuda={varias ? "El que comparten todas tus sucursales, sin la sede." : undefined}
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
              <span
                id="descripcion-cuenta"
                className="self-end text-sm text-ink-muted tabular-nums"
              >
                {descripcion.length}/600
              </span>
              {campos.descripcion && (
                <span className="text-sm font-semibold text-orange-texto">
                  {campos.descripcion}
                </span>
              )}
            </label>

            {!varias && (
              <details
                className="text-ink-soft"
                open={Boolean(valores.marca || campos.marca || campos.sede)}
              >
                <summary className="flex min-h-11 cursor-pointer items-center text-sky-600">
                  ¿Tu sucursal es parte de una marca? (opcional)
                </summary>
                <div className="flex flex-col gap-4 pt-2">
                  <p>
                    Nos ayuda a encontrarte si después se registra quien administra toda la marca.
                  </p>
                  <Campo
                    etiqueta="Marca"
                    name="marca"
                    placeholder="Ej. Hospital Jardín"
                    defaultValue={valores.marca}
                    error={campos.marca}
                  />
                  <Campo
                    etiqueta="Tu sede"
                    name="sede"
                    placeholder="Ej. Neza"
                    defaultValue={valores.sede}
                    error={campos.sede}
                  />
                </div>
              </details>
            )}
          </>
        )}

        <fieldset
          className={unir("flex flex-col gap-4", !soloContacto && "border-t border-mist pt-6")}
        >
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
