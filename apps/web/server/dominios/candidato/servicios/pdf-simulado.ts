import type { GeneradorPdf } from "./pago-y-pdf-tipos";

// Hace del servicio de PDF en local (D-186): un PDF de verdad, con texto que se puede seleccionar, pero
// solo con las letras del CV. No trae el diseño ni la foto: eso lo pone Cloudflare Browser Rendering
// (ADR-009), que dibuja el mismo HTML que recibe esta función.

const ANCHO = 595;
const ALTO = 842;
const MARGEN = 56;
const RENGLON = 15;
const LETRAS_POR_RENGLON = 88;
const POR_HOJA = Math.floor((ALTO - 2 * MARGEN) / RENGLON);
const AVISO = "PDF de prueba: solo el texto. El de verdad sale con tu diseño y tu foto.";

type Renglon = { texto: string; negrita: boolean };

const ENTIDADES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#x27;": "'",
};

/** Un renglón por bloque del HTML; los títulos, en negritas. */
export function renglonesDe(html: string): Renglon[] {
  const cuerpo = html.replace(/^[\s\S]*<body[^>]*>/, "").replace(/<\/body>[\s\S]*$/, "");
  return cuerpo
    .replace(/<(h[12]|strong)[^>]*>/g, "\n\u0001")
    .replace(/<\/?(h[12]|p|div|li|ul|section|header|aside|main|strong)[^>]*>/g, "\n")
    .replace(/<\/span>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&(amp|lt|gt|quot|#x27);/g, (e) => ENTIDADES[e] ?? e)
    .split("\n")
    .flatMap((linea) => {
      const negrita = linea.startsWith("\u0001");
      const texto = linea.replaceAll("\u0001", "").replace(/\s+/g, " ").trim();
      return partir(texto).map((t) => ({ texto: t, negrita }));
    });
}

function partir(texto: string): string[] {
  const renglones: string[] = [];
  let actual = "";
  for (const palabra of texto.split(" ").flatMap((p) => p.match(/.{1,88}/gu) ?? [])) {
    if (actual && actual.length + palabra.length + 1 > LETRAS_POR_RENGLON) {
      renglones.push(actual);
      actual = palabra;
    } else {
      actual = actual ? `${actual} ${palabra}` : palabra;
    }
  }
  if (actual) renglones.push(actual);
  return renglones;
}

/** Lo que WinAnsi, la codificación de las letras de fábrica del PDF, no comparte con Latin-1. */
const WINANSI: Record<string, number> = {
  "€": 0x80,
  "…": 0x85,
  "‘": 0x91,
  "’": 0x92,
  "“": 0x93,
  "”": 0x94,
  "•": 0x95,
  "–": 0x96,
  "—": 0x97,
};

function cadena(texto: string): string {
  const bytes = [...texto.normalize("NFC")].map((letra) => {
    const codigo = letra.codePointAt(0) ?? 63;
    if (letra in WINANSI) return WINANSI[letra] ?? 63;
    const seVe = (codigo >= 32 && codigo < 127) || (codigo >= 160 && codigo < 256);
    return seVe ? codigo : 63;
  });
  return `<${bytes.map((b) => b.toString(16).padStart(2, "0")).join("")}>`;
}

/** Los datos del archivo van en UTF-16, que sí admite cualquier letra. */
function cadenaUtf16(texto: string): string {
  const unidades = Array.from({ length: texto.length }, (_, i) =>
    texto.charCodeAt(i).toString(16).padStart(4, "0"),
  );
  return `<feff${unidades.join("")}>`;
}

export function crearPdfSimulado(): GeneradorPdf {
  return {
    async generar({ html, titulo, autor }) {
      const renglones = [{ texto: AVISO, negrita: false }, ...renglonesDe(html)];
      const hojas: string[] = [];
      for (let i = 0; i < renglones.length; i += POR_HOJA) {
        const texto = renglones
          .slice(i, i + POR_HOJA)
          .map((r) => `/${r.negrita ? "F2" : "F1"} 11 Tf ${cadena(r.texto)} Tj T*`)
          .join("\n");
        hojas.push(`BT ${RENGLON} TL ${MARGEN} ${ALTO - MARGEN} Td\n${texto}\nET`);
      }

      // 1 catálogo, 2 páginas, 3 y 4 letras, 5 datos del archivo; después, cada hoja y su contenido.
      const hoja = (i: number) => 6 + i * 2;
      const letra = (nombre: string) =>
        `<< /Type /Font /Subtype /Type1 /BaseFont /${nombre} /Encoding /WinAnsiEncoding >>`;
      const objetos = [
        "<< /Type /Catalog /Pages 2 0 R /Lang (es-MX) >>",
        `<< /Type /Pages /Count ${hojas.length} /Kids [${hojas.map((_, i) => `${hoja(i)} 0 R`).join(" ")}] >>`,
        letra("Helvetica"),
        letra("Helvetica-Bold"),
        `<< /Title ${cadenaUtf16(titulo)} /Author ${cadenaUtf16(autor)} >>`,
        ...hojas.flatMap((contenido, i) => [
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ANCHO} ${ALTO}] /Contents ${hoja(i) + 1} 0 R ` +
            "/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>",
          `<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`,
        ]),
      ];

      let pdf = "%PDF-1.4\n";
      const lugares = objetos.map((objeto, i) => {
        const lugar = pdf.length;
        pdf += `${i + 1} 0 obj\n${objeto}\nendobj\n`;
        return `${String(lugar).padStart(10, "0")} 00000 n \n`;
      });
      const tabla = pdf.length;
      pdf +=
        `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${lugares.join("")}` +
        `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${tabla}\n%%EOF\n`;
      // Todo es ASCII: las letras con acento ya van en hexadecimal.
      return new TextEncoder().encode(pdf);
    },
  };
}
