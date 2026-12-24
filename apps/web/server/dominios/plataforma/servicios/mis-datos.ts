/** Lo que manda `mis_datos()`: cada fila ya trae sus etiquetas en español. */
export type SeccionDeDatos = { titulo: string; filas: Record<string, unknown>[] };

const FECHA = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "long",
  timeZone: "America/Mexico_City",
});

function valor(v: unknown): string {
  if (typeof v === "boolean") return v ? "Sí" : "No";
  if (Array.isArray(v)) return v.map(valor).join(", ");
  // Los renglones siguientes de un texto largo quedan alineados debajo del primero.
  return String(v).trim().replace(/\r?\n/g, "\r\n    ");
}

/** Texto sencillo: se abre en cualquier celular, sin instalar nada. */
export function escribirMisDatos(secciones: SeccionDeDatos[], ahora = new Date()): string {
  const partes = secciones.map(({ titulo, filas }) => {
    const bloques = filas.map((fila) =>
      Object.entries(fila)
        .filter(([, v]) => v !== null && v !== "" && !(Array.isArray(v) && v.length === 0))
        .map(([etiqueta, v]) => `  ${etiqueta}: ${valor(v)}`)
        .join("\r\n"),
    );
    return `${titulo.toLocaleUpperCase("es-MX")}\r\n${bloques.join("\r\n\r\n") || "  Nada guardado."}`;
  });
  const encabezado = `MIS DATOS EN INARIMEX\r\nPreparado el ${FECHA.format(ahora)}`;
  // La marca del inicio hace que Windows lea bien los acentos.
  return `\uFEFF${[encabezado, ...partes].join("\r\n\r\n\r\n")}\r\n`;
}
