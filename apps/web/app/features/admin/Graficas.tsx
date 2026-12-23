import { unir } from "@inarimex/ui";
import { useState } from "react";

// Gráficas del tablero (RF-80), sin librerías: un solo color por gráfica y siempre con su número.

const numero = new Intl.NumberFormat("es-MX");
export const conComas = (n: number) => numero.format(n);

// La fecha ya viene como día de México: se lee en UTC para que no se recorra.
const DIA = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });
export const diaCorto = (dia: string) => DIA.format(new Date(`${dia}T00:00:00Z`));

/** Cuánto va de una meta. */
export function Medidor({
  titulo,
  valor,
  meta,
  detalle,
}: {
  titulo: string;
  valor: number;
  meta: number;
  detalle: string;
}) {
  const cumplida = valor >= meta;
  const faltan = meta - valor;
  return (
    <div className="flex flex-col gap-3 rounded-tarjeta border border-mist bg-paper-2 p-4 sm:p-6">
      <h2 className="text-ink-soft">{titulo}</h2>
      <p className="text-navy">
        <span className="text-4xl font-semibold">{conComas(valor)}</span>
        <span className="text-lg text-ink-soft">{` de ${conComas(meta)}`}</span>
      </p>
      <div aria-hidden="true" className="h-3 overflow-hidden rounded-full bg-sky-200">
        <div
          className="h-full rounded-full bg-sky-600"
          style={{ width: `${Math.min(100, (valor / meta) * 100)}%` }}
        />
      </div>
      <p className="font-medium text-navy">
        {cumplida
          ? "¡Meta cumplida!"
          : faltan === 1
            ? "Falta 1 para la meta"
            : `Faltan ${conComas(faltan)} para la meta`}
      </p>
      <p className="text-sm text-ink-muted">{detalle}</p>
    </div>
  );
}

/** Una columna por día. Al tocar o pasar por una se lee su número; la tabla los trae todos. */
export function PorDia({
  titulo,
  dias,
  hoy,
}: {
  titulo: string;
  dias: { dia: string; cuantos: number }[];
  hoy: string;
}) {
  const [elegido, setElegido] = useState<string | null>(null);
  const total = dias.reduce((suma, d) => suma + d.cuantos, 0);
  const maximo = Math.max(...dias.map((d) => d.cuantos), 1);
  const visto = dias.find((d) => d.dia === elegido);
  const primero = dias[0];
  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-semibold text-navy">{titulo}</h3>
      <p className="text-ink-soft">
        {visto
          ? `${visto.dia === hoy ? "Hoy" : diaCorto(visto.dia)}: ${conComas(visto.cuantos)}`
          : `${conComas(total)} en 30 días`}
      </p>
      {total > 0 && (
        <div aria-hidden="true">
          <div className="relative border-b border-mist pt-5">
            <span className="absolute top-0 left-0 text-xs text-ink-muted tabular-nums">
              {conComas(maximo)}
            </span>
            <span className="absolute inset-x-0 top-5 border-t border-mist" />
            <div className="relative flex h-24" onPointerLeave={() => setElegido(null)}>
              {dias.map((d) => (
                <div
                  key={d.dia}
                  className="flex h-full min-w-0 flex-1 items-end justify-center px-px"
                  onPointerEnter={() => setElegido(d.dia)}
                  onPointerDown={() => setElegido(d.dia)}
                >
                  <div
                    className={unir(
                      "w-full max-w-6 rounded-t-[4px]",
                      d.dia === elegido ? "bg-navy" : "bg-sky-600",
                    )}
                    style={{ height: `${(d.cuantos / maximo) * 100}%` }}
                  />
                </div>
              ))}
            </div>
          </div>
          <div className="mt-1 flex justify-between text-xs text-ink-muted">
            <span>{primero && diaCorto(primero.dia)}</span>
            <span>Hoy</span>
          </div>
        </div>
      )}
    </div>
  );
}

/** Barras horizontales con su número al final. */
export function PorCategoria({ filas }: { filas: { nombre: string; cuantos: number }[] }) {
  const maximo = Math.max(...filas.map((f) => f.cuantos), 1);
  return (
    <dl className="flex flex-col gap-3">
      {filas.map((f) => (
        <div key={f.nombre} className="grid grid-cols-[7rem_1fr] items-center gap-3">
          <dt className="text-navy">{f.nombre}</dt>
          <dd className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-5 rounded-r-[4px] bg-sky-600"
              style={{ width: `calc((100% - 3.5rem) * ${f.cuantos / maximo})` }}
            />
            <span className="font-medium text-navy">{conComas(f.cuantos)}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
