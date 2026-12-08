import type { ReactNode } from "react";
import type { DatosPlantilla } from "./tipos";

// Piezas de las plantillas. Solo clases de plantillas.css: nada de estilos en línea, que la CSP
// de la app bloquea.

/** Iniciales para cuando no hay foto (RN-04). */
export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  const primera = partes[0]?.[0] ?? "";
  const ultima = partes.length > 1 ? (partes[partes.length - 1]?.[0] ?? "") : "";
  return (primera + ultima).toUpperCase() || "?";
}

export function Foto({ datos }: { datos: DatosPlantilla }) {
  if (datos.fotoUrl) return <img src={datos.fotoUrl} alt="" className="cv-foto" />;
  return (
    <div aria-hidden="true" className="cv-foto cv-iniciales">
      {iniciales(datos.nombre)}
    </div>
  );
}

export function Titulo({ datos }: { datos: DatosPlantilla }) {
  return (
    <>
      <h1 className="cv-nombre">{datos.nombre}</h1>
      {datos.puesto && <p className="cv-puesto">{datos.puesto}</p>}
    </>
  );
}

export function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="cv-seccion">
      <h2>{titulo}</h2>
      <div>{children}</div>
    </section>
  );
}

export function Experiencias({ datos }: { datos: DatosPlantilla }) {
  if (datos.experiencias.length === 0) {
    return <p className="cv-tenue">Busco mi primer empleo.</p>;
  }
  return (
    <>
      {datos.experiencias.map((e) => (
        <div key={`${e.puesto}-${e.empresa}-${e.periodo}`} className="cv-renglon">
          <div className="cv-cabeza">
            <strong>{e.puesto}</strong>
            <span className="cv-fecha">{e.periodo}</span>
          </div>
          <div className="cv-suave">{e.empresa}</div>
          {e.actividades && <p className="cv-actividades">{e.actividades}</p>}
        </div>
      ))}
    </>
  );
}

export function Formaciones({ datos }: { datos: DatosPlantilla }) {
  return (
    <>
      {datos.formaciones.map((f) => (
        <div key={`${f.titulo}-${f.escuela}-${f.periodo}`} className="cv-renglon">
          <div className="cv-cabeza">
            <strong>{f.titulo}</strong>
            <span className="cv-fecha">{f.periodo}</span>
          </div>
          <div className="cv-suave">{f.escuela}</div>
          {f.detalle && <div className="cv-tenue">{f.detalle}</div>}
        </div>
      ))}
      {datos.certificaciones.map((c) => (
        <div key={`${c.nombre}-${c.detalle ?? ""}`} className="cv-cert">
          <strong>{c.nombre}</strong>
          {c.detalle && <span className="cv-tenue"> · {c.detalle}</span>}
        </div>
      ))}
    </>
  );
}

export function Etiquetas({ textos }: { textos: string[] }) {
  return (
    <div className="cv-etiquetas">
      {textos.map((t) => (
        <span key={t}>{t}</span>
      ))}
    </div>
  );
}

export function Lista({ lineas }: { lineas: string[] }) {
  return (
    <ul className="cv-lista">
      {lineas.map((l) => (
        <li key={l}>{l}</li>
      ))}
    </ul>
  );
}

const FILAS_MARCA = ["f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8", "f9"];

/** Marca de agua de la vista previa no pagada (RF-12). Se repite en diagonal sobre toda la hoja. */
export function MarcaDeAgua() {
  return (
    <div aria-hidden="true" data-marca-de-agua="" className="cv-marca">
      {FILAS_MARCA.map((fila) => (
        <div key={fila}>{"Vista previa · InariMex    ".repeat(5)}</div>
      ))}
    </div>
  );
}
