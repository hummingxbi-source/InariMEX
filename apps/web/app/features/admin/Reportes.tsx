import { Link } from "react-router";
import { fechaHora, NOMBRE_ESTADO_REPORTE } from "./textos";

type Resumido = {
  id: string;
  motivo: string;
  estado: keyof typeof NOMBRE_ESTADO_REPORTE;
  fecha: string;
};

/** Los reportes que ha recibido una empresa o un candidato. */
export function Reportes({ lista }: { lista: Resumido[] }) {
  if (lista.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-xl font-semibold">Reportes en su contra</h2>
      <ul className="flex flex-col divide-y divide-mist">
        {lista.map((r) => (
          <li key={r.id} className="py-2">
            <Link
              to={`/admin/reportes/${r.id}`}
              className="inline-flex min-h-11 items-center break-words text-sky-600 underline underline-offset-4"
            >
              {r.motivo}
            </Link>
            <p className="text-sm text-ink-muted">
              {`${NOMBRE_ESTADO_REPORTE[r.estado]} · ${fechaHora(r.fecha)}`}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
