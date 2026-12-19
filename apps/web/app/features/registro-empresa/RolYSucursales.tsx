import type { RolEquipo } from "@inarimex/esquemas";
import { IconoAlerta } from "@inarimex/ui";
import { useId, useState } from "react";
import { Chips } from "../cv/Seleccion";

export const NOMBRE_ROL: Record<RolEquipo, string> = {
  dueno: "Dueño de la cuenta",
  encargado: "Encargado",
  reclutador: "Reclutador",
};

const QUE_PUEDE: Record<RolEquipo, string> = {
  dueno: "Ve todas las sucursales, paga, invita y cambia los datos de la empresa.",
  encargado: "Publica vacantes, revisa postulantes e invita reclutadores en sus sucursales.",
  reclutador: "Revisa postulantes y prepara vacantes. No publica.",
};

/** Qué podrá hacer una persona y en qué sucursales. Lo usan invitar, aceptar y editar. */
export function RolYSucursales({
  roles,
  rolInicial,
  sucursales,
  elegidas = [],
  variasALaVez,
  campos,
}: {
  roles: readonly RolEquipo[];
  rolInicial: RolEquipo;
  sucursales: { valor: string; texto: string }[];
  elegidas?: string[];
  /** Al editar se pueden marcar varias; al invitar, una. */
  variasALaVez: boolean;
  campos: Record<string, string>;
}) {
  const id = useId();
  const [rol, setRol] = useState<RolEquipo>(rolInicial);
  return (
    <>
      <fieldset className="flex flex-col gap-3" aria-describedby={campos.rol ? id : undefined}>
        <legend className="mb-2 text-sm font-medium text-ink-soft">¿Qué podrá hacer?</legend>
        {roles.map((r) => (
          <label
            key={r}
            className="flex cursor-pointer gap-3 rounded-campo border border-mist bg-paper-2 p-4 has-checked:border-navy has-checked:bg-sky-100 has-focus-visible:outline-3 has-focus-visible:outline-sky-500"
          >
            <input
              type="radio"
              name="rol"
              value={r}
              checked={rol === r}
              onChange={() => setRol(r)}
              className="mt-1 size-5 shrink-0 accent-navy focus-visible:outline-none"
            />
            <span className="flex flex-col gap-1">
              <span className="font-semibold text-navy">{NOMBRE_ROL[r]}</span>
              <span className="text-sm text-ink-soft">{QUE_PUEDE[r]}</span>
            </span>
          </label>
        ))}
        {campos.rol && (
          <p id={id} className="flex items-center gap-1.5 text-sm font-semibold text-orange-texto">
            <IconoAlerta tamano={16} />
            {campos.rol}
          </p>
        )}
      </fieldset>
      {rol !== "dueno" && sucursales.length > 1 && (
        <Chips
          leyenda={variasALaVez ? "¿En qué sucursales?" : "¿En qué sucursal?"}
          nombre="sucursales"
          tipo={variasALaVez ? "checkbox" : "radio"}
          opciones={sucursales}
          marcadas={elegidas}
          error={campos.sucursales}
        />
      )}
    </>
  );
}
