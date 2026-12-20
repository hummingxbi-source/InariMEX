import { esquemaContactoEquipo, esquemaPerfilEmpresa } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { useState } from "react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeEmpresa, servicioDeVerificacion } from "../../../server/dominios/empresa";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { AreaTexto } from "../../features/formularios/AreaTexto";
import { CampoCelular } from "../../features/formularios/CampoCelular";
import { Desplegable } from "../../features/formularios/Desplegable";
import { Seccion } from "../../features/formularios/Seccion";
import { useValidacion } from "../../features/formularios/useValidacion";
import { TarjetasSector } from "../../features/primeros-pasos/TarjetasSector";
import { PasoRegistro } from "../../features/registro-empresa/PasoRegistro";
import {
  IconoMarca,
  IconoPersona,
  IconoSucursal,
  IconoSucursales,
} from "../../features/vacantes/iconos";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import type { Route } from "./+types/perfil";
import { encabezadosPrivados, entrarComoEmpresa, errorConEncabezados } from "./acceso.server";

// RF-02 · Perfil de la empresa. La primera vez que entra una cuenta de empresa llega aquí
// después de decir para cuántas sucursales contrata (/empresa/empezar). Después sirve para editarlo.

export function meta({ data }: Route.MetaArgs) {
  return [{ title: `${data?.primeraVez ? "Tu empresa" : "Perfil de tu empresa"} · InariMex` }];
}

export const headers = encabezadosPrivados;

const esRegistro = (request: Request) => new URL(request.url).searchParams.has("registro");

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
  const empresa = await servicioDeEmpresa(sesion, env).obtenerMia(usuario.id);
  const cuantas = new URL(request.url).searchParams.get("sucursales");
  if (!empresa && cuantas !== "una" && cuantas !== "varias") {
    throw redirect("/empresa/empezar", { headers: encabezados });
  }
  // Regresó desde un paso del registro: la pantalla sigue siendo un paso, no otra distinta.
  const enRegistro = !empresa || (empresa.rol === "dueno" && esRegistro(request));
  return data(
    {
      varias: cuantas === "varias",
      esDueno: empresa?.rol === "dueno",
      conEquipo: empresa?.rol === "dueno" || empresa?.rol === "encargado",
      primeraVez: !empresa,
      enRegistro,
      conIdentificacion:
        enRegistro && (await servicioDeVerificacion(sesion, env).pideIdentificacion()),
      valores: {
        nombreComercial: empresa?.nombreComercial ?? "",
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
    if (!creada && !esRegistro(request)) {
      return redirect("/empresa?perfil=guardado", { headers: encabezados });
    }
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

const ENLACE =
  "inline-flex min-h-11 items-center font-medium text-paper-2 underline decoration-sky-500 underline-offset-4 hover:decoration-orange";

export default function PerfilEmpresa({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { valores, primeraVez, enRegistro, varias } = loaderData;
  const soloContacto = !primeraVez && !loaderData.esDueno;
  const { campo, errores, formulario } = useValidacion(
    soloContacto ? esquemaContactoEquipo : esquemaPerfilEmpresa,
    actionData,
  );
  const [sector, setSector] = useState<string>(valores.sector);

  const contenido = (
    <Form method="post" {...formulario} className="flex flex-col gap-6">
      {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}

      {!soloContacto && (
        <>
          <Seccion
            Icono={IconoSucursal}
            titulo="Cómo te conocen"
            texto="Es lo primero que ve quien busca trabajo."
          >
            <Campo
              {...campo("nombreComercial")}
              etiqueta={varias ? "Nombre general de la empresa" : "Nombre comercial"}
              autoComplete="organization"
              placeholder={varias ? "Ej. Hospital Jardín" : "Ej. Clínica Santa Lucía"}
              ayuda={varias ? "El que comparten todas tus sucursales, sin la sede." : undefined}
              defaultValue={valores.nombreComercial}
            />
            <Campo
              {...campo("municipio")}
              etiqueta="Municipio o alcaldía"
              placeholder="Ej. Metepec"
              defaultValue={valores.municipio}
            />
            <AreaTexto
              {...campo("descripcion")}
              etiqueta="Sobre tu empresa (opcional)"
              rows={3}
              maximo={600}
              placeholder="Ej. Clínica con urgencias y consulta externa. Equipo de 40 personas."
              defaultValue={valores.descripcion}
            />
          </Seccion>

          <Seccion
            suelta
            Icono={IconoSucursales}
            titulo="Sector principal"
            texto="Con esto te mostramos a las personas indicadas."
          >
            <TarjetasSector valor={sector} alCambiar={setSector} error={errores.sector} />
          </Seccion>

          {!varias && (
            <Desplegable
              Icono={IconoMarca}
              titulo="¿Tu sucursal es parte de una marca?"
              texto="Por ejemplo, un restaurante con varias sucursales que se llaman igual."
              etiqueta="Opcional"
              abierto={Boolean(valores.marca || valores.sede)}
            >
              <p className="text-sm text-ink-soft">
                Nos ayuda a encontrarte si después se registra quien administra toda la marca.
              </p>
              <Campo
                {...campo("marca")}
                etiqueta="Marca"
                placeholder="Ej. Tacos El Ejemplo"
                defaultValue={valores.marca}
              />
              <Campo
                {...campo("sede")}
                etiqueta="Tu sucursal"
                placeholder="Ej. Centro"
                defaultValue={valores.sede}
              />
            </Desplegable>
          )}
        </>
      )}

      <Seccion
        Icono={IconoPersona}
        titulo="Tus datos de contacto"
        texto="Solo los ve tu empresa y el equipo de InariMex."
      >
        <Campo
          {...campo("puesto")}
          etiqueta="Tu puesto"
          autoComplete="organization-title"
          placeholder="Ej. Coordinadora de recursos humanos"
          defaultValue={valores.puesto}
        />
        <CampoCelular {...campo("celular")} etiqueta="Tu celular" defaultValue={valores.celular} />
      </Seccion>

      <Boton type="submit" anchoCompleto cargando={enviando}>
        {enRegistro ? "Guardar y seguir" : "Guardar cambios"}
      </Boton>
    </Form>
  );

  if (enRegistro) {
    return (
      <PasoRegistro
        paso="empresa"
        regresar={primeraVez ? "/empresa/empezar" : "/empresa/empezar?registro=si"}
        conIdentificacion={loaderData.conIdentificacion}
        descripcion={
          varias ? "Empieza por los datos generales. Después agregas cada sucursal." : undefined
        }
      >
        {contenido}
      </PasoRegistro>
    );
  }
  return (
    <MarcoEmpresa
      empresa={loaderData.nombreEmpresa ?? undefined}
      titulo={soloContacto ? "Tus datos" : "Perfil de tu empresa"}
      detalle={soloContacto ? "Los demás datos los cambia quien administra la cuenta." : undefined}
      regresar={{ a: "/empresa", texto: "Mis vacantes" }}
      junto={
        <nav aria-label="Mi empresa" className="flex flex-wrap gap-x-6">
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
      }
    >
      {contenido}
    </MarcoEmpresa>
  );
}
