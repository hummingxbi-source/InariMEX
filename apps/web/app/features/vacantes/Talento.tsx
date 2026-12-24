import { SECTORES } from "@inarimex/esquemas";
import { Boton, unir } from "@inarimex/ui";
import { Form, Link } from "react-router";
import { Iniciales } from "./Postulantes";
import { NOMBRE_SECTOR, NOMBRE_TURNO } from "./textos";

// Fase 3 · Base de talentos (Parte B, RF-45, RF-116). Resúmenes sin contacto ni foto (D-050: la foto
// se presta a discriminar). "Ver CV" gasta del límite; guardar e invitar no.

const campo =
  "rounded-campo border border-mist bg-paper-2 px-3 py-2 text-navy focus-visible:outline-3 focus-visible:outline-sky-500";

export type FiltrosActuales = {
  texto: string;
  sector: string;
  municipio: string;
  turno: string;
};

/** Barra de filtros. Manda por GET, así los filtros quedan en la URL (RF-45). */
export function FiltrosTalento({ valores }: { valores: FiltrosActuales }) {
  return (
    <Form
      method="get"
      className="flex flex-col gap-3 rounded-tarjeta border border-mist bg-paper-2 p-4"
    >
      <label className="flex flex-col gap-1.5">
        <span className="font-medium text-navy">Buscar por puesto o habilidad</span>
        <input
          type="search"
          name="q"
          defaultValue={valores.texto}
          placeholder="Ej. enfermera, cocinero, inglés"
          className={campo}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1.5">
          <span className="font-medium text-navy">Sector</span>
          <select name="sector" defaultValue={valores.sector} className={campo}>
            <option value="">Todos</option>
            {SECTORES.map((s) => (
              <option key={s} value={s}>
                {NOMBRE_SECTOR[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium text-navy">Municipio</span>
          <input type="text" name="municipio" defaultValue={valores.municipio} className={campo} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium text-navy">Turno</span>
          <select name="turno" defaultValue={valores.turno} className={campo}>
            <option value="">Cualquiera</option>
            {(["matutino", "vespertino", "nocturno", "mixto", "fines_de_semana"] as const).map(
              (t) => (
                <option key={t} value={t}>
                  {NOMBRE_TURNO[t]}
                </option>
              ),
            )}
          </select>
        </label>
      </div>
      <Boton type="submit" variante="secundario" className="self-start">
        Buscar
      </Boton>
    </Form>
  );
}

export type TarjetaTalentoProps = {
  candidatoId: string;
  nombre: string | null;
  municipio: string | null;
  puestoDeseado: string | null;
  habilidades: string[];
  cumple: boolean;
  guardado: boolean;
  yaAbierto: boolean;
};

/** Una persona en los resultados. Sin contacto ni foto. */
export function TarjetaTalento({
  t,
  vacantes,
  volver,
}: {
  t: TarjetaTalentoProps;
  vacantes: { id: string; titulo: string }[];
  volver: string;
}) {
  return (
    <article className="flex flex-col gap-3 rounded-tarjeta border border-mist bg-paper-2 p-4">
      <div className="flex items-start gap-3">
        <Iniciales nombre={t.nombre} />
        <div className="flex min-w-0 grow flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-navy">{t.nombre ?? "Sin nombre"}</h3>
            {!t.cumple && (
              <span className="rounded-full border border-mist px-2.5 py-0.5 text-sm text-ink-muted">
                Le falta algo
              </span>
            )}
            {t.yaAbierto && (
              <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-sm text-navy">
                CV abierto
              </span>
            )}
          </div>
          <p className="text-ink-soft">
            {[t.puestoDeseado, t.municipio].filter(Boolean).join(" · ")}
          </p>
          {t.habilidades.length > 0 && (
            <p className="truncate text-sm text-ink-muted">
              {t.habilidades.slice(0, 5).join(", ")}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Link
          to={`/empresa/talento/${t.candidatoId}`}
          className={unir(
            "inline-flex min-h-11 items-center rounded-boton px-4 font-semibold",
            "bg-navy text-paper-2 hover:bg-navy-700",
          )}
        >
          {t.yaAbierto ? "Ver CV" : "Abrir CV"}
        </Link>
        <Form method="post">
          <input type="hidden" name="volver" value={volver} />
          <input type="hidden" name="candidatoId" value={t.candidatoId} />
          <input type="hidden" name="intent" value={t.guardado ? "quitar" : "guardar"} />
          <Boton type="submit" variante="contorno">
            {t.guardado ? "Quitar de guardados" : "Guardar"}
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
            <input type="hidden" name="candidatoId" value={t.candidatoId} />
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
