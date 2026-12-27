// Comparativo entre sucursales (EMPRESA-REGISTRO 4): una tarjeta por sucursal con lo que lleva cada
// una. Barras en SVG (la CSP ignora los style="", D-098). Solo conteos, sobrio y de datos.

export type FilaComparativo = {
  sucursalId: string;
  nombre: string;
  municipio: string | null;
  vacantesActivas: number;
  postulaciones: number;
  contratados: number;
  tiempoRespuesta: string;
};

function Barra({ valor, maximo }: { valor: number; maximo: number }) {
  const ancho = maximo > 0 ? Math.round((valor / maximo) * 100) : 0;
  return (
    <svg aria-hidden="true" className="block h-2 w-full overflow-hidden rounded-full bg-mist">
      <rect width={`${ancho}%`} height="100%" rx="4" className="fill-sky-500" />
    </svg>
  );
}

export function ComparativoSucursales({ sucursales }: { sucursales: FilaComparativo[] }) {
  const maxPost = Math.max(...sucursales.map((s) => s.postulaciones), 1);
  return (
    <ul className="flex flex-col gap-3">
      {sucursales.map((s) => (
        <li
          key={s.sucursalId}
          className="flex flex-col gap-3 rounded-tarjeta border border-mist bg-paper-2 p-4"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-semibold text-navy">{s.nombre}</h2>
            {s.municipio && <span className="text-sm text-ink-muted">{s.municipio}</span>}
          </div>
          <dl className="grid grid-cols-3 gap-3 text-center">
            <div>
              <dd className="text-xl font-semibold text-navy">{s.vacantesActivas}</dd>
              <dt className="text-xs text-ink-soft">Vacantes abiertas</dt>
            </div>
            <div>
              <dd className="text-xl font-semibold text-navy">{s.postulaciones}</dd>
              <dt className="text-xs text-ink-soft">Se postularon</dt>
            </div>
            <div>
              <dd className="text-xl font-semibold text-navy">{s.contratados}</dd>
              <dt className="text-xs text-ink-soft">Contrataciones</dt>
            </div>
          </dl>
          <Barra valor={s.postulaciones} maximo={maxPost} />
          <p className="text-sm text-ink-soft">
            Primera respuesta: <span className="font-medium text-navy">{s.tiempoRespuesta}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}
