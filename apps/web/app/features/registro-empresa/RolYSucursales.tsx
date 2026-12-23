import type { RolEquipo } from "@inarimex/esquemas";
import { IconoAlerta, type PropsIcono } from "@inarimex/ui";
import { type ComponentType, useId, useState } from "react";
import { IconoMarca, IconoPersona, IconoSucursal } from "../vacantes/iconos";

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

const ICONO_ROL: Record<RolEquipo, ComponentType<PropsIcono>> = {
  dueno: IconoMarca,
  encargado: IconoSucursal,
  reclutador: IconoPersona,
};

/** Una opción grande (rol o sucursal): ícono, nombre y, si hay, qué significa. */
function Opcion({
  tipo,
  nombre,
  valor,
  marcada,
  alCambiar,
  Icono,
  titulo,
  texto,
}: {
  tipo: "radio" | "checkbox";
  nombre: string;
  valor: string;
  marcada?: boolean;
  alCambiar?: () => void;
  Icono: ComponentType<PropsIcono>;
  titulo: string;
  texto?: string;
}) {
  return (
    <label className="presionable flex cursor-pointer items-center gap-3 rounded-campo border border-mist bg-paper-2 p-3 has-checked:border-navy has-checked:bg-sky-100 has-focus-visible:outline-3 has-focus-visible:outline-sky-500 sm:p-4">
      <input
        type={tipo}
        name={nombre}
        value={valor}
        {...(alCambiar ? { checked: marcada, onChange: alCambiar } : { defaultChecked: marcada })}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sky-100 text-navy peer-checked:bg-navy peer-checked:text-paper-2"
      >
        <Icono tamano={20} />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="font-semibold text-navy">{titulo}</span>
        {texto && <span className="text-sm text-ink-soft">{texto}</span>}
      </span>
    </label>
  );
}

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
  /** Casillas (varias) o una sola opción. Invitar, aceptar y editar permiten varias (D-081). */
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
          <Opcion
            key={r}
            tipo="radio"
            nombre="rol"
            valor={r}
            marcada={rol === r}
            alCambiar={() => setRol(r)}
            Icono={ICONO_ROL[r]}
            titulo={NOMBRE_ROL[r]}
            texto={QUE_PUEDE[r]}
          />
        ))}
        {campos.rol && (
          <p id={id} className="flex items-center gap-1.5 text-sm font-semibold text-orange-texto">
            <IconoAlerta tamano={16} />
            {campos.rol}
          </p>
        )}
      </fieldset>
      {rol !== "dueno" && sucursales.length > 1 && (
        <fieldset
          className="flex flex-col gap-3"
          aria-describedby={campos.sucursales ? `${id}-sucursales` : undefined}
        >
          <legend className="mb-2 text-sm font-medium text-ink-soft">
            {variasALaVez ? "¿En qué sucursales?" : "¿En qué sucursal?"}
            {variasALaVez && (
              <span className="font-normal text-ink-muted"> Puedes elegir más de una.</span>
            )}
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {sucursales.map((s) => (
              <Opcion
                key={s.valor}
                tipo={variasALaVez ? "checkbox" : "radio"}
                nombre="sucursales"
                valor={s.valor}
                marcada={elegidas.includes(s.valor)}
                Icono={IconoSucursal}
                titulo={s.texto}
              />
            ))}
          </div>
          {campos.sucursales && (
            <p
              id={`${id}-sucursales`}
              className="flex items-center gap-1.5 text-sm font-semibold text-orange-texto"
            >
              <IconoAlerta tamano={16} />
              {campos.sucursales}
            </p>
          )}
        </fieldset>
      )}
    </>
  );
}
