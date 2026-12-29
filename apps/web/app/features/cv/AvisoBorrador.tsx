import { Aviso, Boton } from "@inarimex/ui";
import { CAMPO_BORRADOR } from "./guardarConBorrador";
import type { useBorrador } from "./useBorrador";

/** Va dentro del formulario: dice qué pasó con lo que escribió y trae la clave del borrador (D-192). */
export function AvisoBorrador({
  clave,
  borrador: { sinConexion, recuperado, descartar },
}: {
  clave: string;
  borrador: Pick<ReturnType<typeof useBorrador>, "sinConexion" | "recuperado" | "descartar">;
}) {
  return (
    <>
      <input type="hidden" name={CAMPO_BORRADOR} value={clave} />
      {sinConexion ? (
        <Aviso tono="atencion" titulo="Todavía no se guarda">
          {sinConexion.seMandaSolo
            ? "No hay conexión. Lo que escribiste se queda en este dispositivo y se manda solo cuando vuelva, si sigues en esta pantalla."
            : "Falló la conexión. Lo que escribiste se queda en este dispositivo. Inténtalo otra vez."}
        </Aviso>
      ) : (
        recuperado && (
          <Aviso tono="info" titulo="Recuperé lo que escribiste">
            <p>Todavía no se guarda en tu CV. Revísalo y sigue.</p>
            <Boton type="button" variante="texto" onClick={descartar}>
              Descartar
            </Boton>
          </Aviso>
        )
      )}
    </>
  );
}
