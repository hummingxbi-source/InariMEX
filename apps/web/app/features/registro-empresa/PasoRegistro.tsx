import { IconoRegresar, unir } from "@inarimex/ui";
import type { ReactNode } from "react";
import { Link } from "react-router";

// Encabezado de los pasos del registro de empresa (RF-110): mismos tramos que "Publicar vacante".
// El último solo existe para quien se registró con un correo genérico (RF-96).
const PASOS = [
  { clave: "sucursales", titulo: "¿Para cuántas sucursales vas a contratar?" },
  { clave: "empresa", titulo: "Tu empresa" },
  { clave: "fiscales", titulo: "Datos fiscales" },
  { clave: "domicilio", titulo: "Domicilio" },
  { clave: "identificacion", titulo: "Confirma quién eres" },
] as const;

export type ClavePasoRegistro = (typeof PASOS)[number]["clave"];

export function PasoRegistro({
  paso,
  conIdentificacion,
  titulo,
  regresar,
  descripcion,
}: {
  paso: ClavePasoRegistro;
  conIdentificacion: boolean;
  titulo?: string;
  regresar?: string;
  descripcion: ReactNode;
}) {
  const pasos = conIdentificacion ? PASOS : PASOS.slice(0, -1);
  const indice = pasos.findIndex((p) => p.clave === paso);
  return (
    <>
      <nav aria-label="Pasos del registro" className="flex flex-col gap-4">
        {regresar && (
          <Link
            to={regresar}
            className="inline-flex min-h-11 items-center gap-1.5 self-start text-sky-600 hover:underline"
          >
            <IconoRegresar tamano={18} />
            Regresar
          </Link>
        )}
        <ol className="flex gap-1.5">
          {pasos.map((p, i) => (
            <li key={p.clave} className="flex-1" aria-current={i === indice ? "step" : undefined}>
              <span className="sr-only">
                {p.titulo}
                {i < indice ? ", listo" : i === indice ? ", paso actual" : ""}
              </span>
              <span
                aria-hidden="true"
                className={unir(
                  "block h-2 rounded-full",
                  i <= indice ? "bg-orange" : "bg-sky-200",
                  i === indice && "ring-2 ring-navy ring-offset-2 ring-offset-paper",
                )}
              />
            </li>
          ))}
        </ol>
      </nav>
      <header className="flex flex-col gap-1">
        <p className="text-sm font-medium text-orange-texto">
          Paso {indice + 1} de {pasos.length}
        </p>
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">
          {titulo ?? pasos[indice]?.titulo}
        </h1>
        <p className="text-ink-soft">{descripcion}</p>
      </header>
    </>
  );
}
