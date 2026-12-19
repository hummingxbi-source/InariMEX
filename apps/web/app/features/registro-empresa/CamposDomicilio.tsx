import { Campo } from "@inarimex/ui";
import type { useValidacion } from "../formularios/useValidacion";

/** Domicilio de un local. Lo comparten la verificación (un local) y la pantalla de cada local. */
export function CamposDomicilio({
  valores,
  campo,
}: {
  valores: { domicilio: string; municipio: string; cp: string };
  campo: ReturnType<typeof useValidacion>["campo"];
}) {
  return (
    <>
      <Campo
        etiqueta="Calle, número y colonia"
        {...campo("domicilio")}
        autoComplete="street-address"
        placeholder="Ej. Av. Juárez 120, Centro"
        defaultValue={valores.domicilio}
      />
      <div className="grid gap-4 sm:grid-cols-[1fr_11rem]">
        <Campo
          etiqueta="Municipio o alcaldía"
          {...campo("municipio")}
          placeholder="Ej. Metepec"
          defaultValue={valores.municipio}
        />
        <Campo
          etiqueta="Código postal"
          {...campo("cp")}
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={5}
          placeholder="Ej. 52140"
          defaultValue={valores.cp}
        />
      </div>
    </>
  );
}
