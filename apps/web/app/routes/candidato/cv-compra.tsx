import { Aviso, Boton, clasesBoton, Tarjeta } from "@inarimex/ui";
import { useEffect } from "react";
import { data, Form, Link, redirect, useNavigation, useRevalidator } from "react-router";
import { NoEncontrado, verificarOrigen } from "../../../server/nucleo";
import { EnlaceDelArchivo } from "../../features/cv/DescargarCv";
import {
  type CompraParaTi,
  diaLargo,
  folioDe,
  NOMBRE_MOMENTO,
  nombreDeCompra,
  totalDe,
} from "../../features/cv/descarga-textos";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { EsperaColita } from "../../features/recorrido/Esperas";
import { ZorroDice } from "../../features/recorrido/Zorro";
import type { Route } from "./+types/cv-compra";
import {
  descargaDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
  errorConEncabezados,
} from "./acceso.server";
import { compraParaTi, idDeCompra } from "./compra-cv.server";

// RF-13 y RF-54 · Una compra: en proceso, lista para descargar, vencida o rechazada, y su comprobante.
// Aquí regresa la persona después de pagar. Lo que diga la dirección no cuenta: el estado sale de la base.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Mi compra · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  try {
    const compra = await descargaDelCandidato(env, acceso).compra(idDeCompra(params));
    return data({ compra: compraParaTi(compra) }, { headers: acceso.encabezados });
  } catch (error) {
    // Ajena o inexistente: el mismo aviso, sin decir cuál de las dos.
    if (!(error instanceof NoEncontrado)) throw error;
    return data({ compra: null }, { status: 404, headers: acceso.encabezados });
  }
}

/** Regresar a la página de la pasarela, si la dejó a medias. */
export async function action({ request, context, params }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoCandidato(request, env);
    encabezados = acceso.encabezados;
    const { url } = await descargaDelCandidato(env, acceso).seguirPagando(idDeCompra(params));
    return redirect(url, { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

const CADA_MS = 4000;
const VECES = 30;

/** Con el pago en proceso, vuelve a preguntar durante 2 minutos. Después, al recargar la pantalla. */
function usePreguntarSiYaQuedo(enProceso: boolean) {
  const { revalidate } = useRevalidator();
  useEffect(() => {
    if (!enProceso) return;
    let veces = 0;
    const reloj = window.setInterval(() => {
      veces += 1;
      if (veces >= VECES) window.clearInterval(reloj);
      if (document.visibilityState === "visible") revalidate();
    }, CADA_MS);
    return () => window.clearInterval(reloj);
  }, [enProceso, revalidate]);
}

export default function MiCompra({ loaderData, actionData }: Route.ComponentProps) {
  const { compra } = loaderData;
  usePreguntarSiYaQuedo(compra?.momento === "en_proceso");
  return (
    <MarcoCandidato pestana="cv">
      <Link
        to="/candidato/cv/compras"
        className="inline-flex min-h-11 items-center self-start text-sky-600 hover:underline print:hidden"
      >
        ← Mis compras
      </Link>
      {compra ? (
        <>
          <h1 className="text-2xl font-semibold text-navy">{nombreDeCompra(compra.diseno)}</h1>
          {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
          <section className="flex flex-col gap-4 print:hidden" aria-live="polite">
            <QueSigue compra={compra} />
          </section>
          <Comprobante compra={compra} />
        </>
      ) : (
        <>
          <h1 className="sr-only">Mi compra</h1>
          <ZorroDice>No encontré esa compra. Aquí están todas las tuyas.</ZorroDice>
          <Link to="/candidato/cv/compras" className={clasesBoton("principal", true)}>
            Ver mis compras
          </Link>
        </>
      )}
    </MarcoCandidato>
  );
}

function QueSigue({ compra }: { compra: CompraParaTi }) {
  const enviando = useNavigation().state !== "idle";
  switch (compra.momento) {
    case "lista":
      return (
        <>
          <ZorroDice>¡Listo! Tu CV ya se puede descargar.</ZorroDice>
          <EnlaceDelArchivo compraId={compra.id} />
          {compra.vigenteHasta && (
            <p className="text-sm text-ink-soft">
              Puedes descargarlo las veces que quieras hasta el {diaLargo(compra.vigenteHasta)}.
            </p>
          )}
        </>
      );
    case "en_proceso":
      return (
        <>
          <EsperaColita texto="Tu pago está en proceso" />
          <p className="text-ink-soft">
            Si pagaste en una tienda o por transferencia, puede tardar en llegar. En cuanto quede,
            aquí sale el botón para descargar tu CV.
          </p>
          <Form method="post">
            <Boton type="submit" variante="contorno" anchoCompleto cargando={enviando}>
              Todavía no pago, regresar a pagar
            </Boton>
          </Form>
        </>
      );
    case "rechazada":
      return (
        <>
          <Aviso tono="atencion" titulo="El pago no pasó">
            No se hizo el cobro. Puedes intentar otra vez o pagar de otra forma.
          </Aviso>
          <Link to="/candidato/cv/pdf" className={clasesBoton("principal", true)}>
            Intentar otra vez
          </Link>
        </>
      );
    case "vencida":
      return (
        <>
          <ZorroDice>
            Este CV se podía descargar hasta el {diaLargo(compra.vigenteHasta ?? compra.creadaEn)}.
            Si lo necesitas otra vez, lo compras de nuevo desde Mi CV.
          </ZorroDice>
          <Link to="/candidato/cv" className={clasesBoton("principal", true)}>
            Ver mi CV
          </Link>
        </>
      );
  }
}

function Comprobante({ compra }: { compra: CompraParaTi }) {
  const renglones: [string, string][] = [
    ["Folio", folioDe(compra.id)],
    ["Fecha", diaLargo(compra.pagadaEn ?? compra.creadaEn)],
    ["Total", totalDe(compra.centavos)],
    ["Estado", NOMBRE_MOMENTO[compra.momento]],
  ];
  const pagada = compra.momento === "lista" || compra.momento === "vencida";
  return (
    <Tarjeta className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold text-navy">
        {pagada ? "Comprobante" : "Detalle de tu compra"}
      </h2>
      <dl className="flex flex-col gap-2">
        {renglones.map(([nombre, valor]) => (
          <div key={nombre} className="flex justify-between gap-4">
            <dt className="text-ink-soft">{nombre}</dt>
            <dd className="text-right font-semibold text-navy tabular-nums">{valor}</dd>
          </div>
        ))}
      </dl>
      {pagada && (
        <>
          <p className="text-sm text-ink-soft">Este comprobante no es una factura.</p>
          <Boton variante="contorno" onClick={() => window.print()} className="print:hidden">
            Guardar o imprimir comprobante
          </Boton>
        </>
      )}
    </Tarjeta>
  );
}
