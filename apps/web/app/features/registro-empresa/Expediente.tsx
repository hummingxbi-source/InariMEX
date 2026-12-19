import { IconoPalomita, type PropsIcono, unir } from "@inarimex/ui";
import type { ReactNode } from "react";
import { IconoDocumento, IconoPersona, IconoSucursal, IconoUbicacion } from "../vacantes/iconos";
import { inicialesEmpresa } from "../vacantes/Marca";

/** En qué va la revisión, con lo que sí puede hacer mientras espera. */
export function AvanceRevision({
  enviada,
  children,
}: {
  enviada: string | null;
  children: ReactNode;
}) {
  const etapas = [
    { titulo: "Recibimos tus datos", texto: enviada ? `El ${enviada}` : "Ya los tenemos" },
    {
      titulo: "Los estamos revisando",
      texto: "Comparamos tu RFC, tu constancia y tu domicilio. No tienes que hacer nada.",
    },
    {
      titulo: "Publicas tus vacantes",
      texto: "En cuanto te verifiquemos. Si la dejas lista ahora, sale más rápido.",
    },
  ];
  return (
    <section aria-label="En qué va la revisión" className="flex flex-col gap-2">
      <ol>
        {etapas.map((e, i) => (
          <li
            key={e.titulo}
            aria-current={i === 1 ? "step" : undefined}
            className="relative flex gap-4 pb-6"
          >
            {i < 2 && (
              <span
                aria-hidden="true"
                className={unir(
                  "absolute top-9 bottom-0 left-[17px] w-0.5",
                  i === 0 ? "bg-navy" : "bg-mist",
                )}
              />
            )}
            <span
              aria-hidden="true"
              className={unir(
                "relative flex size-9 shrink-0 items-center justify-center rounded-full",
                i === 0 && "bg-navy text-paper-2",
                i === 1 && "late border-2 border-orange bg-paper-2",
                i === 2 && "border-2 border-mist bg-paper-2 text-sm font-semibold text-ink-muted",
              )}
            >
              {i === 0 && <IconoPalomita tamano={20} />}
              {i === 1 && <span className="size-3 rounded-full bg-orange" />}
              {i === 2 && "3"}
            </span>
            <div className="flex flex-col pt-1">
              <h2
                className={unir("font-semibold", i === 2 ? "text-ink-soft" : "text-lg text-navy")}
              >
                {e.titulo}
              </h2>
              <p className="text-ink-soft">{e.texto}</p>
            </div>
          </li>
        ))}
      </ol>
      {children}
    </section>
  );
}

/** Los datos de la empresa como una ficha: su nombre y RFC arriba, lo demás abajo. */
export function Expediente({
  titulo,
  empresa,
  fiscales,
  conConstancia,
  domicilio,
  verificada,
}: {
  titulo: string;
  empresa: string;
  fiscales: { rfc: string; razonSocial: string; cpFiscal: string };
  conConstancia: boolean;
  domicilio?: { domicilio: string; municipio: string; cp: string } | undefined;
  verificada: boolean;
}) {
  const datos: { Icono: (p: PropsIcono) => ReactNode; nombre: string; valor: string }[] = [
    { Icono: IconoPersona, nombre: "Razón social", valor: fiscales.razonSocial },
    { Icono: IconoUbicacion, nombre: "Código postal fiscal", valor: fiscales.cpFiscal },
  ];
  if (domicilio) {
    datos.push({
      Icono: IconoSucursal,
      nombre: "Donde trabajará la gente",
      valor: [domicilio.domicilio, domicilio.municipio, domicilio.cp].filter(Boolean).join(", "),
    });
  }
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold text-navy">{titulo}</h2>
      <div className="overflow-hidden rounded-tarjeta border border-navy bg-paper-2">
        <div className="flex items-center gap-4 bg-navy px-4 py-5 text-paper-2 sm:px-6">
          <span
            aria-hidden="true"
            className="flex size-14 shrink-0 items-center justify-center rounded-tarjeta bg-paper-2 text-lg font-semibold text-navy"
          >
            {inicialesEmpresa(empresa)}
          </span>
          <div className="flex min-w-0 flex-col">
            <p className="text-lg leading-snug font-semibold break-words">{empresa}</p>
            <p className="text-sky-200 tabular-nums">
              <span className="sr-only">RFC </span>
              {fiscales.rfc || "Sin RFC"}
            </p>
          </div>
        </div>
        <dl className="divide-y divide-mist px-4 sm:px-6">
          {datos.map(({ Icono, nombre, valor }) => (
            <div key={nombre} className="flex gap-4 py-4">
              <Icono tamano={22} className="mt-0.5 shrink-0 text-sky-600" />
              <div className="flex min-w-0 flex-col">
                <dt className="text-sm text-ink-muted">{nombre}</dt>
                <dd className="font-medium break-words text-navy">{valor || "Sin capturar"}</dd>
              </div>
            </div>
          ))}
        </dl>
        {conConstancia && (
          <a
            href="/empresa/verificacion/constancia"
            className="flex min-h-14 items-center gap-4 border-t border-mist bg-sky-100 px-4 py-3 text-navy hover:bg-sky-200 sm:px-6"
          >
            <IconoDocumento tamano={22} className="shrink-0 text-sky-600" />
            <span className="flex-1 font-medium">Constancia de Situación Fiscal</span>
            <span className="text-sm text-sky-600 underline underline-offset-4">Descargar</span>
          </a>
        )}
        {verificada && (
          <p className="flex items-center gap-2 border-t border-mist px-4 py-3 text-sm font-medium text-cumple sm:px-6">
            <IconoPalomita tamano={18} />
            Verificada por InariMex
          </p>
        )}
      </div>
    </section>
  );
}
