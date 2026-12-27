import { renderToStaticMarkup } from "react-dom/server";
import { AVISOS, type Contenido } from "./avisos";
import { enCalendario } from "./calendario";

// Correos de aviso (Parte C; A y B escriben los textos de los suyos en avisos.ts).

export type Adjunto = { nombre: string; tipo: string; contenido: string };
export type Correo = { asunto: string; html: string; texto: string; adjuntos?: Adjunto[] };

const FIRMA = "Cada talento tiene su lugar.";
const BAJA = "Dejar de recibir estos correos";

/**
 * Arma un aviso, o `null` si el tipo no existe o le faltan datos. `urlBaja` va solo en los que se
 * pueden apagar.
 */
export function armarCorreo(
  tipo: string,
  datos: unknown,
  urlApp: string,
  urlBaja?: string,
): Correo | null {
  const c = leer(tipo, datos);
  if (!c) return null;
  const enlace = new URL(c.boton.ruta, urlApp).href;
  return {
    asunto: enUnaLinea(c.asunto),
    html: `<!doctype html>${renderToStaticMarkup(<Plantilla contenido={c} enlace={enlace} urlBaja={urlBaja} />)}`,
    texto: enTexto(c, enlace, urlBaja),
    ...(c.evento && {
      adjuntos: [
        {
          nombre: "entrevista.ics",
          tipo: "text/calendar; charset=utf-8; method=PUBLISH",
          contenido: enCalendario({ ...c.evento, enlace }),
        },
      ],
    }),
  };
}

/** El mismo aviso para la lista de la app (RF-61), o `null` si no se puede armar. */
export function resumirAviso(
  tipo: string,
  datos: unknown,
): { titulo: string; nota: string | null; ruta: string } | null {
  const c = leer(tipo, datos);
  return c && { titulo: enUnaLinea(c.asunto), nota: c.cita?.texto ?? null, ruta: c.boton.ruta };
}

function leer(tipo: string, datos: unknown): Contenido | null {
  if (!Object.hasOwn(AVISOS, tipo)) return null;
  return AVISOS[tipo as keyof typeof AVISOS].safeParse(datos).data ?? null;
}

/** Los nombres los escriben personas: sin saltos de línea y con un largo razonable. */
function enUnaLinea(asunto: string): string {
  const limpio = asunto.replace(/[\s\p{Cc}]+/gu, " ").trim();
  return limpio.length > 120 ? `${limpio.slice(0, 119)}…` : limpio;
}

function enTexto(c: Contenido, enlace: string, urlBaja?: string): string {
  return [
    c.titulo,
    ...(c.lista ? [c.lista.map((renglon) => `- ${renglon}`).join("\n")] : []),
    ...c.parrafos,
    ...(c.cita ? [`${c.cita.etiqueta}: ${c.cita.texto}`] : []),
    `${c.boton.texto}: ${enlace}`,
    `${FIRMA}\nEl zorro de InariMex`,
    c.pie,
    ...(urlBaja ? [`${BAJA}: ${urlBaja}`] : []),
  ].join("\n\n");
}

// Tablas y estilos en línea: es lo que entienden los programas de correo. Mismos colores que las
// plantillas de Supabase Auth (supabase/templates).
const TEXTO = { fontSize: 16, lineHeight: 1.5, color: "#3A4B6B", paddingBottom: 16 };

function Plantilla({
  contenido: c,
  enlace,
  urlBaja,
}: {
  contenido: Contenido;
  enlace: string;
  urlBaja?: string | undefined;
}) {
  return (
    <html lang="es-MX">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width" />
        <title>{c.titulo}</title>
      </head>
      <body
        style={{
          margin: 0,
          padding: 0,
          background: "#F6F1E8",
          fontFamily: "'DM Sans',Arial,sans-serif",
          color: "#1C3561",
        }}
      >
        <table
          role="presentation"
          width="100%"
          cellPadding={0}
          cellSpacing={0}
          style={{ background: "#F6F1E8", padding: "32px 16px" }}
        >
          <tbody>
            <tr>
              <td align="center">
                <table
                  role="presentation"
                  width="100%"
                  cellPadding={0}
                  cellSpacing={0}
                  style={{
                    maxWidth: 480,
                    background: "#FBF8F2",
                    border: "1px solid #C9D2E1",
                    borderRadius: 14,
                    padding: 32,
                    textAlign: "left",
                  }}
                >
                  <tbody>
                    <tr>
                      <td style={{ fontSize: 22, fontWeight: 600, paddingBottom: 24 }}>
                        Inari<span style={{ color: "#A95216" }}>MEX</span>
                      </td>
                    </tr>
                    <tr>
                      <td style={{ fontSize: 22, fontWeight: 600, paddingBottom: 12 }}>
                        {c.titulo}
                      </td>
                    </tr>
                    {c.lista && (
                      <tr>
                        <td style={TEXTO}>
                          <ul style={{ margin: 0, paddingLeft: 20 }}>
                            {c.lista.map((renglon, i) => (
                              // biome-ignore lint/suspicious/noArrayIndexKey: es HTML fijo y dos renglones pueden ser iguales.
                              <li key={i}>{renglon}</li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                    )}
                    {c.parrafos.map((parrafo) => (
                      <tr key={parrafo}>
                        <td style={TEXTO}>{parrafo}</td>
                      </tr>
                    ))}
                    {c.cita && (
                      <tr>
                        <td style={TEXTO}>
                          <strong style={{ color: "#1C3561" }}>{c.cita.etiqueta}</strong>
                          <br />
                          <span style={{ whiteSpace: "pre-line" }}>{c.cita.texto}</span>
                        </td>
                      </tr>
                    )}
                    <tr>
                      <td style={{ padding: "8px 0 24px" }}>
                        <a
                          href={enlace}
                          style={{
                            display: "inline-block",
                            background: "#F3842E",
                            color: "#1C3561",
                            fontWeight: 600,
                            fontSize: 16,
                            textDecoration: "none",
                            padding: "14px 24px",
                            borderRadius: 8,
                          }}
                        >
                          {c.boton.texto}
                        </a>
                      </td>
                    </tr>
                    <tr>
                      <td style={TEXTO}>
                        {FIRMA}
                        <br />
                        El zorro de InariMex
                      </td>
                    </tr>
                    <tr>
                      <td style={{ fontSize: 14, lineHeight: 1.5, color: "#55627C" }}>
                        {c.pie}
                        {urlBaja && (
                          <>
                            <br />
                            <a href={urlBaja} style={{ color: "#55627C" }}>
                              {BAJA}
                            </a>
                          </>
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>
      </body>
    </html>
  );
}
