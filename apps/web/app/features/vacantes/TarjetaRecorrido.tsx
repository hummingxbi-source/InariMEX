import { Boton, unir } from "@inarimex/ui";
import { Form, Link } from "react-router";
import { Iniciales } from "./Postulantes";

// Fase 4 · Recorrido de talento (EMPRESA-CIERRE 3.2, 10.2 #3): descubrir perfiles de corrido, como
// un scroll de redes. Tarjeta más grande y envolvente que la de la búsqueda, un perfil a la vez.
// Sin contacto ni foto (D-050). Mismas acciones que la base: abrir CV, guardar e invitar.

export type PerfilRecorrido = {
  candidatoId: string;
  nombre: string | null;
  municipio: string | null;
  puestoDeseado: string | null;
  habilidades: string[];
  disponibilidad: string | null;
  cumple: boolean;
  guardado: boolean;
  yaAbierto: boolean;
};

const campo =
  "rounded-campo border border-mist bg-paper-2 px-3 py-2 text-navy focus-visible:outline-3 focus-visible:outline-sky-500";

export function TarjetaRecorrido({
  p,
  vacantes,
  volver,
}: {
  p: PerfilRecorrido;
  vacantes: { id: string; titulo: string }[];
  volver: string;
}) {
  return (
    <article className="flex flex-col gap-4 rounded-tarjeta border border-mist bg-paper-2 p-6">
      <div className="flex items-start gap-4">
        <Iniciales nombre={p.nombre} />
        <div className="flex min-w-0 grow flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xl font-semibold text-navy">{p.nombre ?? "Sin nombre"}</h3>
            {p.cumple && (
              <span className="rounded-full bg-cumple-fondo px-2.5 py-0.5 text-sm font-medium text-cumple">
                Encaja contigo
              </span>
            )}
            {p.yaAbierto && (
              <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-sm text-navy">
                CV abierto
              </span>
            )}
          </div>
          <p className="text-lg text-ink-soft">
            {[p.puestoDeseado, p.municipio].filter(Boolean).join(" · ") || "Perfil de talento"}
          </p>
          {p.disponibilidad && <p className="text-sm text-ink-muted">{p.disponibilidad}</p>}
        </div>
      </div>

      {p.habilidades.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {p.habilidades.slice(0, 8).map((h) => (
            <li
              key={h}
              className="rounded-full border border-mist bg-paper px-3 py-1 text-sm text-navy"
            >
              {h}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Link
          to={`/empresa/talento/${p.candidatoId}`}
          className={unir(
            "inline-flex min-h-11 items-center rounded-boton px-4 font-semibold",
            "bg-navy text-paper-2 hover:bg-navy-700",
          )}
        >
          {p.yaAbierto ? "Ver CV" : "Abrir CV"}
        </Link>
        <Form method="post">
          <input type="hidden" name="volver" value={volver} />
          <input type="hidden" name="candidatoId" value={p.candidatoId} />
          <input type="hidden" name="intent" value={p.guardado ? "quitar" : "guardar"} />
          <Boton type="submit" variante="contorno">
            {p.guardado ? "Quitar de guardados" : "Guardar"}
          </Boton>
        </Form>
      </div>

      {vacantes.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer text-sm font-medium text-sky-600">
            Invitar a una vacante
          </summary>
          <Form method="post" className="mt-2 flex flex-wrap items-end gap-2">
            <input type="hidden" name="volver" value={volver} />
            <input type="hidden" name="candidatoId" value={p.candidatoId} />
            <input type="hidden" name="intent" value="invitar" />
            <label className="flex grow flex-col gap-1.5">
              <span className="sr-only">Vacante</span>
              <select name="vacanteId" required className={campo}>
                <option value="">Elige una vacante…</option>
                {vacantes.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.titulo}
                  </option>
                ))}
              </select>
            </label>
            <Boton type="submit" variante="contorno">
              Invitar
            </Boton>
          </Form>
        </details>
      )}
    </article>
  );
}
