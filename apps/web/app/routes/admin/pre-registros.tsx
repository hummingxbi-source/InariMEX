import { esquemaVaciar } from "@inarimex/esquemas";
import { Aviso, Boton, Casilla, IconoAlerta, Tarjeta } from "@inarimex/ui";
import { useId } from "react";
import { data, Form, redirect, useNavigation } from "react-router";
import { servicioDePreregistros } from "../../../server/dominios/plataforma";
import {
  datosDeFormulario,
  EntradaInvalida,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { conComas } from "../../features/admin/Graficas";
import { MarcoAdmin } from "../../features/admin/MarcoAdmin";
import type { Route } from "./+types/pre-registros";
import {
  encabezadosPrivados,
  entrarComoAdmin,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

// Pasar los pre-registros de la landing a la app y ver cuántos ya abrieron su cuenta (RF-84).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Pre-registros · InariMex" }, { name: "robots", content: "noindex" }];
}

export const headers = encabezadosPrivados;

const TAMANO_MAXIMO = 4 * 1024 * 1024;

const numero = (busqueda: URLSearchParams, clave: string) => {
  const valor = Number(busqueda.get(clave));
  return Number.isSafeInteger(valor) && valor > 0 ? valor : 0;
};

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarComoAdmin(request, env);
  try {
    const resumen = await servicioDePreregistros(sesion, env).resumen();
    const busqueda = new URL(request.url).searchParams;
    return data(
      {
        resumen,
        hecho: busqueda.get("hecho"),
        nuevos: numero(busqueda, "nuevos"),
        repetidos: numero(busqueda, "repetidos"),
      },
      { headers: encabezados },
    );
  } catch (error) {
    return errorDeCarga(error);
  }
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  let intento = "importar";
  try {
    verificarOrigen(request);
    const acceso = await entrarComoAdmin(request, env);
    encabezados = acceso.encabezados;
    const pesado = new EntradaInvalida({ archivo: "El archivo pesa más de 4 MB. Divídelo." });
    // Corta antes de leer el cuerpo si anuncia ser demasiado grande (margen para el formulario).
    if (Number(request.headers.get("Content-Length") ?? "0") > TAMANO_MAXIMO + 64 * 1024) {
      throw pesado;
    }
    const formulario = await request.formData();
    const servicio = servicioDePreregistros(acceso.sesion, env);

    if (formulario.get("intento") === "vaciar") {
      intento = "vaciar";
      validar(esquemaVaciar, datosDeFormulario(formulario));
      await servicio.vaciar();
      return redirect("/admin/pre-registros?hecho=vaciar", { headers: encabezados });
    }

    const archivo = formulario.get("archivo");
    if (!(archivo instanceof Blob) || archivo.size === 0) {
      throw new EntradaInvalida({ archivo: "Elige el archivo" });
    }
    if (archivo.size > TAMANO_MAXIMO) throw pesado;
    const r = await servicio.importar(new Uint8Array(await archivo.arrayBuffer()));
    return redirect(
      `/admin/pre-registros?hecho=importar&nuevos=${r.nuevos}&repetidos=${r.repetidos}`,
      { headers: encabezados },
    );
  } catch (error) {
    const r = errorConEncabezados(error, encabezados);
    return data({ ...r.data, intento }, r.init ?? undefined);
  }
}

function Avance({
  titulo,
  total,
  activados,
}: {
  titulo: string;
  total: number;
  activados: number;
}) {
  return (
    <Tarjeta>
      <h2 className="text-ink-soft">{titulo}</h2>
      <p className="text-3xl font-semibold text-navy tabular-nums">{conComas(total)}</p>
      <p className="text-ink-soft">
        {total === 0
          ? "Todavía no hay"
          : `${conComas(activados)} ya ${activados === 1 ? "abrió" : "abrieron"} su cuenta (${Math.round((activados / total) * 100)}%)`}
      </p>
    </Tarjeta>
  );
}

const registros = (n: number) => `${conComas(n)} ${n === 1 ? "registro" : "registros"}`;

export default function PreRegistros({ loaderData, actionData }: Route.ComponentProps) {
  const { resumen, hecho, nuevos, repetidos } = loaderData;
  const id = useId();
  const navegacion = useNavigation();
  const enCurso = navegacion.formMethod === "POST" ? navegacion.formData?.get("intento") : null;
  const alImportar = actionData?.intento === "importar" ? actionData : undefined;
  const alVaciar = actionData?.intento === "vaciar" ? actionData : undefined;
  const errorArchivo = alImportar?.campos?.archivo;
  const total = resumen.candidatos + resumen.empresas;

  return (
    <MarcoAdmin
      titulo="Pre-registros"
      detalle="Quienes apartaron su lugar en la página. Los reconozco por su correo cuando abren su cuenta."
      regresar={{ a: "/admin", texto: "Por revisar" }}
    >
      {!actionData && hecho === "importar" && (
        <Aviso tono="exito">
          {`Importé ${registros(nuevos)}.`}
          {repetidos > 0 &&
            ` Omití ${registros(repetidos)}: ya en la lista o con el correo repetido.`}
        </Aviso>
      )}
      {!actionData && hecho === "vaciar" && <Aviso tono="exito">Vacié la lista.</Aviso>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Avance
          titulo="Candidatos"
          total={resumen.candidatos}
          activados={resumen.candidatosActivados}
        />
        <Avance titulo="Empresas" total={resumen.empresas} activados={resumen.empresasActivadas} />
      </div>

      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-xl font-semibold">Importar</h2>
          <p className="text-ink-soft">
            Un archivo CSV con las columnas numero, tipo, correo y sector. El número es el orden en
            que llegaron y el tipo es candidato o empresa. Puedes importarlo otra vez si llegan más:
            los que ya están no se repiten.
          </p>
        </div>
        <Form
          key={`${nuevos}-${total}`}
          method="post"
          encType="multipart/form-data"
          noValidate
          className="flex flex-col items-start gap-5"
        >
          {alImportar?.error && !errorArchivo && <Aviso tono="error">{alImportar.error}</Aviso>}
          <input type="hidden" name="intento" value="importar" />
          <div className="flex w-full flex-col gap-2">
            <label htmlFor={id} className="text-sm font-medium text-ink-soft">
              Archivo CSV
            </label>
            <input
              id={id}
              type="file"
              name="archivo"
              accept=".csv,text/csv"
              aria-invalid={!!errorArchivo}
              aria-describedby={errorArchivo ? `${id}-error` : undefined}
              className="min-h-12 w-full rounded-campo border border-mist bg-paper-2 px-3 py-2.5 text-navy"
            />
            {errorArchivo && (
              <p
                id={`${id}-error`}
                className="mensaje-campo flex items-start gap-1.5 text-sm font-semibold text-orange-texto"
              >
                <IconoAlerta tamano={16} className="mt-0.5 shrink-0" />
                {errorArchivo}
              </p>
            )}
          </div>
          <Boton type="submit" cargando={enCurso === "importar"}>
            Importar
          </Boton>
        </Form>
        <p className="text-ink-soft">
          Solo guardo el correo, el tipo, el número y el sector. Borra el archivo de tu computadora
          cuando termines.
        </p>
      </section>

      {total > 0 && (
        <details
          open={!!alVaciar}
          className="rounded-tarjeta border border-mist bg-paper-2 p-4 sm:px-6"
        >
          <summary className="min-h-11 cursor-pointer content-center font-semibold text-navy">
            Vaciar la lista
          </summary>
          <Form
            method="post"
            encType="multipart/form-data"
            noValidate
            className="mt-3 flex flex-col items-start gap-5 [&>*]:w-full"
          >
            <p className="text-ink-soft">
              Úsalo solo si importaste el archivo equivocado. Las cuentas no se borran, pero pierden
              su número hasta que importes la lista otra vez.
            </p>
            {alVaciar?.error && !alVaciar.campos?.confirmo && (
              <Aviso tono="error">{alVaciar.error}</Aviso>
            )}
            <input type="hidden" name="intento" value="vaciar" />
            <div className="flex flex-col gap-1">
              <Casilla name="confirmo" etiqueta={`Entiendo que se quitan ${registros(total)}`} />
              {alVaciar?.campos?.confirmo && (
                <p className="text-sm font-semibold text-orange-texto">
                  {alVaciar.campos.confirmo}
                </p>
              )}
            </div>
            <Boton type="submit" variante="contorno" cargando={enCurso === "vaciar"}>
              Vaciar la lista
            </Boton>
          </Form>
        </details>
      )}
    </MarcoAdmin>
  );
}
