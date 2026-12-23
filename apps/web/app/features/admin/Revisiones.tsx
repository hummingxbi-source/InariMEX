import { IconoAlerta, IconoPalomita } from "@inarimex/ui";
import { fechaHora, LISTA_69B_SAT, SITUACION_69B } from "./textos";

/** Lo que necesita del expediente que manda el loader. */
type DatosPorRevisar = {
  empresa: { nombre: string; sector: string; estado: string; seguridad: string };
  rfcs: { conConstancia: boolean }[];
  sucursales: { domicilio: string | null; municipio: string | null; cp: string | null }[];
  avisos: {
    mismoNombre: string[];
    mismoRfc: string[];
    cerradas: {
      cerradaEn: string;
      historial: { objeto: string; estado: string; motivo: string | null; fecha: string }[];
    }[];
  };
  lista69b: {
    corte: string | null;
    alDia: boolean;
    encontrados: { rfc: string; situacion: "presunto" | "definitivo" }[];
  };
  identidad: { dominio: string | null };
};

type Consulta = { texto: string; enlace?: { a: string; texto: string } };

const mapa = (busqueda: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(busqueda)}`;

/** Lo que la app ya comprobó y lo que le toca a quien revisa (EMPRESA-CIERRE 2.1). */
export function Revisiones({ expediente }: { expediente: DatosPorRevisar }) {
  const { empresa, rfcs, sucursales, avisos, lista69b, identidad } = expediente;
  const domicilio = sucursales.find((s) => s.domicilio);

  const app: { bien: boolean; texto: string }[] = [
    avisos.mismoRfc.length
      ? { bien: false, texto: `Este RFC ya se usó en otra cuenta: ${avisos.mismoRfc.join(", ")}` }
      : { bien: true, texto: "El RFC tiene formato válido y no está en otra cuenta" },
    avisos.mismoNombre.length
      ? { bien: false, texto: `Hay otra cuenta con este nombre: ${avisos.mismoNombre.join(", ")}` }
      : { bien: true, texto: "No hay otra cuenta con el mismo nombre" },
  ];
  for (const { rfc, situacion } of lista69b.encontrados) {
    app.push({
      bien: false,
      texto: `El RFC ${rfc} está en la lista 69-B como ${SITUACION_69B[situacion]}`,
    });
  }
  if (lista69b.alDia && rfcs.length > 0 && lista69b.encontrados.length === 0) {
    app.push({
      bien: true,
      texto: `El RFC no aparece en la lista 69-B del SAT${lista69b.corte ? ` (al ${lista69b.corte})` : ""}`,
    });
  }
  for (const c of avisos.cerradas) {
    const casos = c.historial.map(
      (h) => `${h.objeto} ${h.estado} el ${fechaHora(h.fecha)}${h.motivo ? ` (${h.motivo})` : ""}`,
    );
    app.push({
      bien: false,
      texto: `Este RFC tuvo otra cuenta, cerrada el ${fechaHora(c.cerradaEn)}: ${
        casos.join("; ") || "sin pausas ni suspensiones"
      }`,
    });
  }
  if (empresa.estado === "en_revision" && !rfcs.some((r) => r.conConstancia)) {
    app.push({ bien: false, texto: "No encontré el archivo de la constancia" });
  }
  if (empresa.seguridad !== "normal") {
    app.push({ bien: false, texto: "La cuenta está pausada, suspendida o en cierre" });
  }

  const tuyas: Consulta[] = [
    ...(lista69b.alDia
      ? []
      : [
          {
            texto: "El RFC no aparece en la lista 69-B. No tengo la lista al día: búscalo ahí.",
            enlace: { a: LISTA_69B_SAT, texto: "Lista del SAT" },
          },
        ]),
    {
      texto:
        "El código QR de la constancia abre una página de sat.gob.mx y los datos son los mismos.",
    },
    {
      texto: "El negocio y su domicilio existen, y no es una casa particular.",
      enlace: {
        a: mapa(
          [empresa.nombre, domicilio?.domicilio, domicilio?.municipio, domicilio?.cp]
            .filter(Boolean)
            .join(", "),
        ),
        texto: "Google Maps",
      },
    },
    {
      texto: "Aparece en el directorio de negocios del INEGI.",
      enlace: { a: "https://www.inegi.org.mx/app/mapa/denue/default.aspx", texto: "DENUE" },
    },
  ];
  if (empresa.sector === "escuelas") {
    tuyas.push({
      texto: "Tiene Clave de Centro de Trabajo. Si no aparece, llama antes de rechazar.",
      enlace: { a: "https://siged.sep.gob.mx/SIGED/escuelas.html", texto: "Buscador de la SEP" },
    });
  }
  if (empresa.sector === "salud") {
    tuyas.push({
      texto: "Está en el catálogo CLUES. Si no aparece, llama antes de rechazar.",
      enlace: { a: "https://gobi.salud.gob.mx/Bases_Clues.html", texto: "Catálogo CLUES" },
    });
  }
  tuyas.push(
    { texto: "Contrata para sí misma: no es una agencia que recluta para terceros." },
    {
      texto: identidad.dominio
        ? `El correo de quien registra termina en ${identidad.dominio}. Compáralo con el sitio de la empresa.`
        : "La INE es de quien registra. Solo prueba que trabaja ahí si es persona física y el nombre coincide; si no, llama al teléfono público.",
    },
  );

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">Qué revisar</h2>
      <ul className="flex flex-col gap-2">
        {app.map(({ bien, texto }) => (
          <li key={texto} className="flex gap-2">
            {bien ? (
              <IconoPalomita tamano={20} className="mt-0.5 shrink-0 text-cumple" />
            ) : (
              <IconoAlerta tamano={20} className="mt-0.5 shrink-0 text-orange-texto" />
            )}
            <span className={bien ? "text-ink-soft" : "font-medium text-navy"}>{texto}</span>
          </li>
        ))}
      </ul>
      <h3 className="font-semibold">Te toca a ti</h3>
      <ol className="flex list-decimal flex-col gap-3 pl-6 text-ink-soft">
        {tuyas.map(({ texto, enlace }) => (
          <li key={texto}>
            {texto}{" "}
            {enlace && (
              <a
                href={enlace.a}
                target="_blank"
                rel="noreferrer"
                className="text-sky-600 underline underline-offset-4"
              >
                {enlace.texto}
              </a>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
