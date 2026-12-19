// Lo que necesita una plantilla para dibujar el CV. Solo texto ya validado: la plantilla no
// consulta nada ni conoce la base. La misma plantilla sirve para la vista previa (RF-12) y para
// el PDF (RF-13, ADR-009).

export type DisenoCv = "clasico" | "moderno" | "compacto";

export type DatosPlantilla = {
  nombre: string;
  puesto: string | null;
  /** Correo, celular y municipio ya formateados. Se omiten los que vengan vacíos. */
  contacto: string[];
  /** URL de la foto (firmada, de vida corta) o null para mostrar iniciales (RN-04). */
  fotoUrl: string | null;
  resumen: string | null;
  experiencias: {
    puesto: string;
    empresa: string;
    periodo: string;
    actividades: string | null;
  }[];
  formaciones: { titulo: string; escuela: string; periodo: string; detalle: string | null }[];
  certificaciones: { nombre: string; detalle: string | null }[];
  habilidades: string[];
  idiomas: string[];
  /** Líneas cortas de "lo que busca": turno, disponibilidad, sueldo. */
  preferencias: string[];
};
