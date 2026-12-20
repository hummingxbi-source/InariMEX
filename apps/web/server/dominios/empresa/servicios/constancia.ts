/**
 * Lee los datos de una Constancia de Situación Fiscal del SAT a partir de su texto (D-075). Sirve
 * para dos cosas:
 *   1. llenar RFC, razón social y código postal fiscal para que la persona solo confirme;
 *   2. avisar si lo que escribe no coincide con su propia constancia.
 *
 * No prueba que el documento sea auténtico: un PDF se puede editar. La autenticidad la revisa
 * InariMex con el código QR de la constancia, que abre una página de sat.gob.mx (pedido para C en
 * DECISIONES.md). Si el texto no se puede leer (una foto, un escaneo), todo regresa null y la
 * persona escribe los datos como antes.
 */
export type DatosDeConstancia = {
  rfc: string | null;
  razonSocial: string | null;
  cpFiscal: string | null;
  /** "ACTIVO", "SUSPENDIDO"… Tal como lo escribe el SAT. */
  estatus: string | null;
  /** Folio de la Cédula de Identificación Fiscal (idCIF). Lo usa quien revisa para validar en el SAT. */
  idCif: string | null;
};

const RFC = /[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}/;

/** Los PDF del SAT a veces separan letras o meten saltos raros: se deja todo en una línea. */
function normalizar(texto: string): string {
  return texto
    .normalize("NFC")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t\r\n]+/g, " ")
    .trim();
}

/** Lo que sigue a una etiqueta hasta la siguiente etiqueta conocida. */
function despues(texto: string, etiqueta: RegExp, hasta: RegExp): string | null {
  const inicio = texto.search(etiqueta);
  if (inicio < 0) return null;
  const resto = texto.slice(inicio).replace(etiqueta, "");
  const fin = resto.search(hasta);
  const valor = (fin < 0 ? resto.slice(0, 200) : resto.slice(0, fin)).trim();
  return valor.length > 0 ? valor : null;
}

// Etiquetas que vienen después de los nombres en la constancia. Cortan el valor anterior.
const SIGUIENTE =
  /\s(?:R[ée]gimen Capital|Nombre Comercial|Fecha inicio de operaciones|Estatus en el padr[óo]n|Fecha de [úu]ltimo cambio|Primer Apellido|Segundo Apellido|CURP|Datos del domicilio|C[óo]digo Postal|Nombre \(s\))\s*:?/i;

export function datosDeConstancia(crudo: string): DatosDeConstancia {
  const texto = normalizar(crudo);

  const rfc =
    texto.match(new RegExp(`RFC\\s*:\\s*(${RFC.source})`))?.[1] ?? texto.match(RFC)?.[0] ?? null;

  // Persona moral: "Denominación/Razón Social: CLÍNICA EJEMPLO". Persona física: nombre y apellidos.
  const moral = despues(texto, /Denominaci[óo]n\s*\/\s*Raz[óo]n\s*Social\s*:/i, SIGUIENTE);
  let razonSocial = moral;
  if (!razonSocial) {
    const partes = [
      despues(texto, /Nombre\s*\(s\)\s*:/i, SIGUIENTE),
      despues(texto, /Primer Apellido\s*:/i, SIGUIENTE),
      despues(texto, /Segundo Apellido\s*:/i, SIGUIENTE),
    ].filter((p): p is string => Boolean(p));
    razonSocial = partes.length > 0 ? partes.join(" ") : null;
  }

  return {
    rfc,
    razonSocial: razonSocial ? razonSocial.slice(0, 200) : null,
    cpFiscal: texto.match(/C[óo]digo Postal\s*:\s*([0-9]{5})/i)?.[1] ?? null,
    estatus:
      texto.match(/Estatus en el padr[óo]n\s*:\s*([A-ZÁÉÍÓÚÑ]+)/i)?.[1]?.toUpperCase() ?? null,
    idCif: texto.match(/idCIF\s*:\s*([0-9]{6,})/i)?.[1] ?? null,
  };
}

/** Si la constancia no trae nada útil, para no presumir datos vacíos. */
export function constanciaLegible(d: DatosDeConstancia): boolean {
  return d.rfc !== null && (d.razonSocial !== null || d.cpFiscal !== null);
}
