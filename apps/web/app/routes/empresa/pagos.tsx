import { esquemaUsoCfdi, USOS_CFDI } from "@inarimex/esquemas";
import { Aviso, Boton, clasesBoton, Tarjeta } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeFacturas, totalConIva } from "../../../server/dominios/empresa";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { Opciones } from "../../features/formularios/Opciones";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NotaZorro } from "../../features/vacantes/NotaZorro";
import type { Route } from "./+types/pagos";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

// EMPRESA-CIERRE 5.3 · "Pagos" del lado de la empresa: elegir el uso de CFDI una vez, ver las
// facturas y descargar el PDF y el XML cuando estén listas. Solo el dueño (la factura y el RFC son
// suyos). La solicitud se crea sola al pagar (C) y Luis sube los archivos desde su panel.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Pagos y facturas · InariMex" }];
}

export const headers = encabezadosPrivados;

/** Plazo que ve la empresa (EMPRESA-CIERRE 5.3). Configurable con Luis más adelante. */
const DIAS_HABILES_FACTURA = 2;

const PESOS = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const FECHA = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "America/Mexico_City",
});
export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  if (empresa.rol !== "dueno") throw redirect("/empresa", { headers: acceso.encabezados });
  try {
    const facturas = servicioDeFacturas(acceso.sesion, env);
    const [datos, lista] = await Promise.all([facturas.datos(), facturas.listar()]);
    return data(
      {
        empresa: empresa.nombreComercial,
        guardado: new URL(request.url).searchParams.get("uso") === "guardado",
        datos: datos
          ? {
              rfcId: datos.rfcId,
              rfc: datos.rfc,
              razonSocial: datos.razonSocial,
              usoCfdi: datos.usoCfdi,
            }
          : null,
        facturas: lista.map((f) => ({
          id: f.id,
          estado: f.estado,
          total: PESOS.format(totalConIva(f)),
          fecha: FECHA.format(new Date(f.creadoEn)),
          tienePdf: f.tienePdf,
          tieneXml: f.tieneXml,
        })),
      },
      { headers: acceso.encabezados },
    );
  } catch (error) {
    errorDeCarga(error, acceso.encabezados);
  }
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const { rfcId, uso } = validar(esquemaUsoCfdi, datosDeFormulario(await request.formData()));
    await servicioDeFacturas(acceso.sesion, env).elegirUso(rfcId, uso);
    return redirect("/empresa/pagos?uso=guardado", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function Pagos({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { datos, facturas, guardado } = loaderData;
  return (
    <MarcoEmpresa
      empresa={loaderData.empresa}
      titulo="Pagos y facturas"
      detalle="Tus facturas y el uso de CFDI con el que las emitimos."
      regresar={{ a: "/empresa", texto: "Inicio" }}
    >
      {guardado && (
        <p className="text-ink-soft" role="status">
          Guardé tu uso de CFDI.
        </p>
      )}
      {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}

      {datos ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-navy">Uso de CFDI</h2>
          <Tarjeta>
            <p className="text-sm text-ink-soft">
              Tus facturas salen a nombre de{" "}
              <span className="font-medium text-navy">{datos.razonSocial}</span> ({datos.rfc}).
              Elige una vez el uso de CFDI; lo usamos en todas.
            </p>
            <Form method="post" className="mt-4 flex flex-col gap-4">
              <input type="hidden" name="rfcId" value={datos.rfcId} />
              <Opciones
                leyenda="Uso de CFDI"
                nombre="uso"
                opciones={USOS_CFDI.map((u) => ({
                  valor: u.clave,
                  texto: `${u.clave} · ${u.texto}`,
                }))}
                marcadas={datos.usoCfdi ? [datos.usoCfdi] : []}
              />
              <Boton type="submit" cargando={enviando} className="self-start">
                {datos.usoCfdi ? "Cambiar uso de CFDI" : "Guardar uso de CFDI"}
              </Boton>
            </Form>
          </Tarjeta>
        </section>
      ) : (
        <Aviso tono="info" titulo="Primero verifica tu empresa">
          Cuando verifiquemos tu RFC, aquí eliges tu uso de CFDI y aparecen tus facturas.
        </Aviso>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-navy">Tus facturas</h2>
        {facturas.length === 0 ? (
          <NotaZorro>
            Todavía no tienes facturas. Cuando pagues un plan, preparo tu factura sola: estará lista
            en {DIAS_HABILES_FACTURA} días hábiles y la descargas aquí.
          </NotaZorro>
        ) : (
          <ul className="flex flex-col gap-3">
            {facturas.map((f) => (
              <li key={f.id}>
                <Tarjeta>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-semibold text-navy">{f.total}</p>
                    <span className="text-sm text-ink-muted">{f.fecha}</span>
                  </div>
                  {f.estado === "lista" ? (
                    <div className="mt-3 flex flex-wrap gap-3">
                      {f.tienePdf && (
                        <Link
                          to={`/empresa/factura/${f.id}/pdf`}
                          reloadDocument
                          className={clasesBoton("contorno")}
                        >
                          Descargar PDF
                        </Link>
                      )}
                      {f.tieneXml && (
                        <Link
                          to={`/empresa/factura/${f.id}/xml`}
                          reloadDocument
                          className={clasesBoton("contorno")}
                        >
                          Descargar XML
                        </Link>
                      )}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-ink-soft">
                      Tu factura estará lista en {DIAS_HABILES_FACTURA} días hábiles. Te aviso por
                      correo.
                    </p>
                  )}
                </Tarjeta>
              </li>
            ))}
          </ul>
        )}
      </section>
    </MarcoEmpresa>
  );
}
