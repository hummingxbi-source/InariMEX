import { clasesBoton, IconoFlecha } from "@inarimex/ui";
import { Link } from "react-router";
import { IconoSucursal } from "../vacantes/iconos";

export type SucursalEnLista = {
  id: string;
  nombreCorto: string | null;
  domicilio: string;
  municipio: string;
  cp: string;
  estado: "pendiente" | "verificada" | "rechazada";
};

/** Sucursales de la empresa. `mostrarEstado`: la empresa ya pasó su revisión. */
export function ListaSucursales({
  sucursales,
  agregar,
  mostrarEstado = false,
}: {
  sucursales: SucursalEnLista[];
  agregar: boolean;
  mostrarEstado?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col divide-y divide-mist rounded-tarjeta border border-mist bg-paper-2">
        {sucursales.map((s) => {
          const completa = Boolean(s.domicilio && s.cp && s.nombreCorto);
          const domicilio = `${s.domicilio}, ${s.municipio}`;
          return (
            <li key={s.id}>
              <Link
                to={`/empresa/sucursales/${s.id}`}
                className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-sky-100"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-sky-100 text-navy">
                  <IconoSucursal tamano={22} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-semibold text-navy">
                    {s.nombreCorto ?? (mostrarEstado ? "Tu sucursal" : "Primera sucursal")}
                  </span>
                  {completa || mostrarEstado ? (
                    <span className="truncate text-sm text-ink-muted">{domicilio}</span>
                  ) : (
                    <span className="text-sm text-orange-texto">Falta completar sus datos</span>
                  )}
                  {mostrarEstado && s.estado !== "verificada" && (
                    <span className="text-sm text-orange-texto">
                      {s.estado === "rechazada" ? "Corrige el domicilio" : "En revisión"}
                    </span>
                  )}
                </span>
                <IconoFlecha tamano={18} className="shrink-0 text-sky-600" />
              </Link>
            </li>
          );
        })}
      </ul>
      {agregar && (
        <Link to="/empresa/sucursales/nueva" className={clasesBoton("contorno", true)}>
          Agregar otra sucursal
        </Link>
      )}
    </div>
  );
}
