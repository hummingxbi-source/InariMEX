import { esquemaPerfilEmpresa } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { useState } from "react";
import { data, Form, redirect, useNavigation } from "react-router";
import { servicioDeEmpresa, servicioDeVerificacion } from "../../../server/dominios/empresa";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { AreaTexto } from "../../features/formularios/AreaTexto";
import { Desplegable } from "../../features/formularios/Desplegable";
import { useValidacion } from "../../features/formularios/useValidacion";
import { TarjetasSector } from "../../features/primeros-pasos/TarjetasSector";
import { AccionRegistro, GrupoRegistro } from "../../features/registro-empresa/MarcoRegistro";
import { PasoRegistro } from "../../features/registro-empresa/PasoRegistro";
import {
  RESUMEN,
  useDesdeElResumen,
  vieneDelResumen,
} from "../../features/registro-empresa/resumen";
import { IconoMarca } from "../../features/vacantes/iconos";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import type { Route } from "./+types/perfil";
import { encabezadosPrivados, entrarComoEmpresa, errorConEncabezados } from "./acceso.server";

// RF-02 · Perfil de la empresa. En el registro es la etapa 1, "Tu empresa": solo nombre y sector
// (y la marca, si es una sucursal suelta). La descripción y el contacto ya no van aquí (D-073): la
// descripción se escribe después, en el perfil público, y el contacto en la etapa de verificación.
// Ya dentro del panel, solo el dueño lo edita; los demás tienen "Tus datos" (/empresa/mis-datos).

export function meta({ data }: Route.MetaArgs) {
  return [{ title: `${data?.enRegistro ? "Tu empresa" : "Perfil de la empresa"} · InariMex` }];
}

export const headers = encabezadosPrivados;

const esRegistro = (request: Request) => new URL(request.url).searchParams.has("registro");

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
  const empresa = await servicioDeEmpresa(sesion, env).obtenerMia(usuario.id);
  const parametros = new URL(request.url).searchParams;
  const cuantas = parametros.get("sucursales");
  if (!empresa && cuantas !== "una" && cuantas !== "varias") {
    throw redirect("/empresa/empezar", { headers: encabezados });
  }
  // Encargado y reclutador no editan la empresa: sus datos de contacto están en "Tus datos".
  if (empresa && empresa.rol !== "dueno") {
    throw redirect("/empresa/mis-datos", { headers: encabezados });
  }
  // Regresó desde un paso del registro: la pantalla sigue siendo un paso, no otra distinta.
  const enRegistro = !empresa || esRegistro(request);
  // Con empresa, si contrata para varias sale de sus sucursales, no de la URL.
  const sucursales = empresa
    ? await servicioDeVerificacion(sesion, env).misSucursales(usuario.id)
    : [];
  // Lo que eligió en "¿Para cuántas sucursales?" manda: si cambia de "Solo una" a "Varias" ya
  // con la empresa creada, la pantalla también cambia (R-23).
  const varias =
    cuantas === "varias" ||
    (cuantas !== "una" &&
      (sucursales.length > 1 || sucursales.some((s) => s.nombreCorto !== null)));
  return data(
    {
      varias,
      primeraVez: !empresa,
      enRegistro,
      guardado: parametros.get("perfil") === "guardado",
      valores: {
        nombreComercial: empresa?.nombreComercial ?? "",
        sector: empresa?.sector ?? "",
        descripcion: empresa?.descripcion ?? "",
        marca: empresa?.marca ?? "",
        sede: empresa?.sede ?? "",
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
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const datos = validar(esquemaPerfilEmpresa, datosDeFormulario(await request.formData()));
    const { creada } = await servicioDeEmpresa(acceso.sesion, env).guardarPerfil(
      acceso.usuario.id,
      datos,
    );
    if (!creada && !esRegistro(request)) {
      return redirect("/empresa/perfil?perfil=guardado", { headers: encabezados });
    }
    if (vieneDelResumen(request)) return redirect(RESUMEN, { headers: encabezados });
    // Sigue la etapa 2, "Dónde contratas". Con varias (recién elegido), empieza por la primera
    // sucursal, que todavía no tiene nombre.
    if (new URL(request.url).searchParams.get("sucursales") === "varias") {
      const { sucursales } = await servicioDeVerificacion(acceso.sesion, env).expediente(
        acceso.usuario.id,
      );
      if (sucursales[0] && sucursales.length === 1 && !sucursales[0].nombreCorto) {
        return redirect(`/empresa/sucursales/${sucursales[0].id}`, { headers: encabezados });
      }
    }
    return redirect("/empresa/verificacion/domicilio", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function PerfilEmpresa({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { valores, primeraVez, enRegistro, varias } = loaderData;
  const { campo, errores, formulario } = useValidacion(esquemaPerfilEmpresa, actionData);
  const [sector, setSector] = useState<string>(valores.sector);
  const [nombreEscrito, setNombreEscrito] = useState(valores.nombreComercial);
  const alResumen = useDesdeElResumen();

  const nombre = (
    <Campo
      {...campo("nombreComercial")}
      etiqueta={varias ? "Nombre de la empresa" : "Nombre de tu negocio"}
      autoComplete="organization"
      placeholder={varias ? "Ej. Hospital Jardín" : "Ej. Clínica Santa Lucía"}
      ayuda={
        varias
          ? "El que comparten todas tus sucursales, sin la sede. Las sucursales las nombras después."
          : "Como te conocen los candidatos y como sale en tus vacantes."
      }
      defaultValue={valores.nombreComercial}
      onChange={(e) => setNombreEscrito(e.currentTarget.value)}
    />
  );
  // Con varias, enseña desde aquí cómo se verá cada sucursal: nombre general + el de la sede.
  const comoTeVen = varias && enRegistro && (
    <div className="flex flex-col gap-2 rounded-tarjeta border border-mist bg-paper-2 p-4">
      <p className="text-sm text-ink-soft">Así verán los candidatos cada sucursal:</p>
      <ul className="flex flex-col gap-1 font-semibold text-navy">
        {["Centro", "Neza"].map((sede) => (
          <li key={sede}>
            {nombreEscrito.trim() || "Hospital Jardín"}{" "}
            <span className="font-normal text-ink-soft">{sede}</span>
          </li>
        ))}
      </ul>
      <p className="text-sm text-ink-soft">
        En el siguiente paso le pones nombre y domicilio a cada sucursal.
      </p>
    </div>
  );
  const sectores = (
    <GrupoRegistro
      titulo="¿A qué se dedica?"
      texto="Con esto te mostramos a las personas indicadas."
    >
      <TarjetasSector valor={sector} alCambiar={setSector} error={errores.sector} />
    </GrupoRegistro>
  );
  const marca = !varias && (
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
  );

  if (enRegistro) {
    return (
      <PasoRegistro
        paso="empresa"
        pregunta={varias ? "¿Cómo se llama tu empresa?" : "¿Cómo se llama tu negocio?"}
        regresar={
          alResumen
            ? { a: RESUMEN, texto: "Volver al resumen" }
            : primeraVez
              ? "/empresa/empezar"
              : "/empresa/empezar?registro=si"
        }
        seguirDespues={!primeraVez}
      >
        <Form method="post" {...formulario} className="flex flex-col gap-8">
          {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
          {nombre}
          {comoTeVen}
          {sectores}
          {marca}
          {/* La descripción no se pide aquí: se conserva la que hubiera. */}
          <input type="hidden" name="descripcion" value={valores.descripcion} />
          <AccionRegistro>
            <Boton type="submit" anchoCompleto cargando={enviando}>
              Guardar y seguir
            </Boton>
          </AccionRegistro>
        </Form>
      </PasoRegistro>
    );
  }

  return (
    <MarcoEmpresa
      titulo="Perfil de la empresa"
      detalle="Es lo que ven los candidatos de tu empresa en cada vacante."
    >
      {loaderData.guardado && (
        <p className="text-ink-soft" role="status">
          Guardé los cambios del perfil.
        </p>
      )}
      <Form method="post" {...formulario} className="flex flex-col gap-8">
        {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
        {nombre}
        <AreaTexto
          {...campo("descripcion")}
          etiqueta="Sobre tu empresa (opcional)"
          rows={4}
          maximo={600}
          placeholder="Ej. Clínica con urgencias y consulta externa. Equipo de 40 personas."
          defaultValue={valores.descripcion}
        />
        {sectores}
        {marca}
        <Boton type="submit" anchoCompleto cargando={enviando}>
          Guardar cambios
        </Boton>
      </Form>
    </MarcoEmpresa>
  );
}
