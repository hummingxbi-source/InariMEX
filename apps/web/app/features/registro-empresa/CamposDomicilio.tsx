import { Campo } from "@inarimex/ui";

/** Domicilio de un local. Lo comparten la verificación (un local) y la pantalla de cada local. */
export function CamposDomicilio({
  valores,
  campos,
}: {
  valores: { domicilio: string; municipio: string; cp: string };
  campos: Record<string, string>;
}) {
  return (
    <>
      <Campo
        etiqueta="Calle, número y colonia"
        name="domicilio"
        autoComplete="street-address"
        placeholder="Ej. Av. Juárez 120, Centro"
        defaultValue={valores.domicilio}
        error={campos.domicilio}
      />
      <div className="grid gap-4 sm:grid-cols-[1fr_11rem]">
        <Campo
          etiqueta="Municipio o alcaldía"
          name="municipio"
          placeholder="Ej. Metepec"
          defaultValue={valores.municipio}
          error={campos.municipio}
        />
        <Campo
          etiqueta="Código postal"
          name="cp"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={5}
          placeholder="Ej. 52140"
          defaultValue={valores.cp}
          error={campos.cp}
        />
      </div>
    </>
  );
}
