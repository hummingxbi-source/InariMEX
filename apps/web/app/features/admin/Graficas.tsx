import { useState } from "react";

// Gráficas del tablero (RF-80), sin librerías: un solo color por gráfica y siempre con su número.
// Las barras son SVG porque la CSP ignora los style="" que llegan en el HTML.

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
      <svg aria-hidden="true" className="block h-3 w-full rounded-full bg-sky-200">
        <rect
          width={`${Math.min(100, (valor / meta) * 100)}%`}
          height="100%"
          rx="6"
          className="fill-sky-600"
        />
      </svg>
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
                  {/* La barra baja más allá del borde: así solo se redondea arriba. */}
                  <svg aria-hidden="true" className="block h-full w-full max-w-6">
                    <rect
                      y={`${100 - (d.cuantos / maximo) * 100}%`}
                      width="100%"
                      height="110%"
                      rx="4"
                      className={d.dia === elegido ? "fill-navy" : "fill-sky-600"}
                    />
                  </svg>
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

/** De cada paso, cuántos llegaron y qué parte de los del paso anterior siguió. */
export function Embudo({
  titulo,
  pasos,
}: {
  titulo: string;
  pasos: { nombre: string; cuantos: number }[];
}) {
  const primero = pasos[0]?.cuantos ?? 0;
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-semibold text-navy">{titulo}</h3>
      {primero === 0 ? (
        <p className="text-ink-soft">Nadie se ha registrado en este tiempo.</p>
      ) : (
        <ol className="flex flex-col gap-4">
          {pasos.map((p, i) => {
            const antes = pasos[i - 1]?.cuantos;
            return (
              <li key={p.nombre} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-navy">{p.nombre}</span>
                  <span className="font-semibold text-navy tabular-nums">
                    {conComas(p.cuantos)}
                  </span>
                </div>
                <svg aria-hidden="true" className="block h-3 w-full">
                  <rect
                    width={`${(p.cuantos / primero) * 100}%`}
                    height="100%"
                    rx="4"
                    className="fill-sky-600"
                  />
                </svg>
                {antes !== undefined && antes > 0 && (
                  <span className="text-sm text-ink-muted">
                    {`Siguió el ${Math.round((p.cuantos / antes) * 100)} % del paso anterior`}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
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
          {/* El espacio de la derecha es para el número de la barra más larga. */}
          <dd className="pr-14">
            <span className="sr-only">{conComas(f.cuantos)}</span>
            <svg aria-hidden="true" className="block h-5 w-full overflow-visible">
              <rect
                width={`${(f.cuantos / maximo) * 100}%`}
                height="100%"
                rx="4"
                className="fill-sky-600"
              />
              <text
                x={`${(f.cuantos / maximo) * 100}%`}
                y="50%"
                dx={f.cuantos > 0 ? 8 : 0}
                dominantBaseline="central"
                className="fill-navy font-medium"
              >
                {conComas(f.cuantos)}
              </text>
            </svg>
          </dd>
        </div>
      ))}
    </dl>
  );
}
