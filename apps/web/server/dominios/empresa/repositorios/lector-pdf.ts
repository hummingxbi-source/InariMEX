/**
 * Saca el texto de un PDF dentro del Worker (D-075), con la versión de PDF.js para entornos sin
 * Node que trae `unpdf`. Solo lee texto: no ejecuta nada del PDF ni dibuja páginas.
 *
 * Si el PDF no trae texto (una foto escaneada), está dañado o tarda demasiado, regresa null y la
 * persona llena los datos a mano. Nunca rompe la subida del documento.
 */
export type LectorPdf = (bytes: Uint8Array) => Promise<string | null>;

/** La constancia del SAT cabe en 2 o 3 páginas; con 4 basta. */
const PAGINAS = 4;
/** El análisis corre en el hilo del Worker: si tarda, se abandona. */
const LIMITE_MS = 4000;

export const leerTextoDePdf: LectorPdf = async (bytes) => {
  try {
    const { extractText, getDocumentProxy } = await import("unpdf");
    // PDF.js se queda con el buffer: se le pasa una copia para no tocar el que se guarda.
    const trabajo = (async () => {
      const pdf = await getDocumentProxy(new Uint8Array(bytes));
      const paginas = Array.from({ length: Math.min(pdf.numPages, PAGINAS) }, (_, i) => i + 1);
      const { text } = await extractText(pdf, { mergePages: true, pages: paginas });
      return text;
    })();
    let reloj: ReturnType<typeof setTimeout> | undefined;
    const tiempo = new Promise<null>((resolver) => {
      reloj = setTimeout(() => resolver(null), LIMITE_MS);
    });
    const texto = await Promise.race([trabajo, tiempo]).finally(() => clearTimeout(reloj));
    return texto && texto.trim().length > 0 ? texto : null;
  } catch {
    // Sin datos del documento en el registro (RNF-38).
    console.warn("lector_pdf_fallo");
    return null;
  }
};
