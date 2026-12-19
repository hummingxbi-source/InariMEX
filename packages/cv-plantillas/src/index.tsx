import type { ComponentType } from "react";
import { Clasico, Compacto, Moderno } from "./disenos";
import { MarcaDeAgua } from "./piezas";
import type { DatosPlantilla, DisenoCv } from "./tipos";

// Plantillas del CV (Parte A). Las usa la vista previa (RF-12) y, más adelante, el PDF (RF-13).
// Necesitan plantillas.css: la app la importa en app.css y el PDF la incrusta en su HTML.

export { ALTO_A4, ANCHO_A4 } from "./estilos";
export { iniciales } from "./piezas";
export type { DatosPlantilla, DisenoCv } from "./tipos";

const PLANTILLAS: Record<DisenoCv, ComponentType<{ datos: DatosPlantilla }>> = {
  clasico: Clasico,
  moderno: Moderno,
  compacto: Compacto,
};

/**
 * Dibuja el CV en una hoja A4 de 794 × 1123 px. Con `marcaDeAgua` es la vista previa no pagada:
 * la marca va encima del contenido y no se puede seleccionar.
 */
export function PlantillaCv({
  datos,
  diseno,
  marcaDeAgua,
}: {
  datos: DatosPlantilla;
  diseno: DisenoCv;
  marcaDeAgua: boolean;
}) {
  const Plantilla = PLANTILLAS[diseno];
  return (
    <div data-diseno={diseno} className="cv-marco">
      <Plantilla datos={datos} />
      {marcaDeAgua && <MarcaDeAgua />}
    </div>
  );
}
