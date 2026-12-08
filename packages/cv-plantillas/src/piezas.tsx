import type { CSSProperties, ReactNode } from "react";
import { COLOR } from "./estilos";
import type { DatosPlantilla } from "./tipos";

/** Iniciales para cuando no hay foto (RN-04). */
export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  const primera = partes[0]?.[0] ?? "";
  const ultima = partes.length > 1 ? (partes[partes.length - 1]?.[0] ?? "") : "";
  return (primera + ultima).toUpperCase() || "?";
}

export function Foto({
  datos,
  tamano,
  fondo = COLOR.sky100,
  color = COLOR.navy,
}: {
  datos: DatosPlantilla;
  tamano: number;
  fondo?: string;
  color?: string;
}) {
  const estilo: CSSProperties = {
    width: tamano,
    height: tamano,
    borderRadius: "50%",
    flexShrink: 0,
    objectFit: "cover",
  };
  if (datos.fotoUrl) return <img src={datos.fotoUrl} alt="" style={estilo} />;
  return (
    <div
      aria-hidden="true"
      style={{
        ...estilo,
        background: fondo,
        color,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 600,
        fontSize: tamano * 0.36,
      }}
    >
      {iniciales(datos.nombre)}
    </div>
  );
}

export function Seccion({
  titulo,
  children,
  color = COLOR.navy,
  linea = true,
  espacio = 18,
}: {
  titulo: string;
  children: ReactNode;
  color?: string;
  linea?: boolean;
  espacio?: number;
}) {
  return (
    <section style={{ marginTop: espacio }}>
      <h2
        style={{
          margin: 0,
          fontSize: 12,
          fontWeight: 600,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color,
          paddingBottom: 4,
          borderBottom: linea ? `1px solid ${COLOR.linea}` : "none",
        }}
      >
        {titulo}
      </h2>
      <div style={{ marginTop: 8 }}>{children}</div>
    </section>
  );
}

export function Experiencias({
  datos,
  compacto = false,
}: {
  datos: DatosPlantilla;
  compacto?: boolean;
}) {
  if (datos.experiencias.length === 0) {
    return <p style={{ margin: 0, color: COLOR.tintaTenue }}>Busco mi primer empleo.</p>;
  }
  return (
    <>
      {datos.experiencias.map((e, i) => (
        <div
          key={`${e.puesto}-${e.empresa}-${e.periodo}`}
          style={{ marginTop: i === 0 ? 0 : compacto ? 8 : 12 }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
            <strong style={{ color: COLOR.navy }}>{e.puesto}</strong>
            <span style={{ color: COLOR.tintaTenue, whiteSpace: "nowrap" }}>{e.periodo}</span>
          </div>
          <div style={{ color: COLOR.tintaSuave }}>{e.empresa}</div>
          {e.actividades && <p style={{ margin: "4px 0 0" }}>{e.actividades}</p>}
        </div>
      ))}
    </>
  );
}

export function Formaciones({ datos }: { datos: DatosPlantilla }) {
  return (
    <>
      {datos.formaciones.map((f, i) => (
        <div key={`${f.titulo}-${f.escuela}-${f.periodo}`} style={{ marginTop: i === 0 ? 0 : 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
            <strong style={{ color: COLOR.navy }}>{f.titulo}</strong>
            <span style={{ color: COLOR.tintaTenue, whiteSpace: "nowrap" }}>{f.periodo}</span>
          </div>
          <div style={{ color: COLOR.tintaSuave }}>{f.escuela}</div>
          {f.detalle && <div style={{ color: COLOR.tintaTenue }}>{f.detalle}</div>}
        </div>
      ))}
      {datos.certificaciones.map((c) => (
        <div key={`${c.nombre}-${c.detalle ?? ""}`} style={{ marginTop: 8 }}>
          <strong style={{ color: COLOR.navy, fontWeight: 500 }}>{c.nombre}</strong>
          {c.detalle && <span style={{ color: COLOR.tintaTenue }}> · {c.detalle}</span>}
        </div>
      ))}
    </>
  );
}

export function Etiquetas({
  textos,
  fondo,
  color,
}: {
  textos: string[];
  fondo: string;
  color: string;
}) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
      {textos.map((t) => (
        <span
          key={t}
          style={{ background: fondo, color, borderRadius: 999, padding: "2px 10px", fontSize: 12 }}
        >
          {t}
        </span>
      ))}
    </div>
  );
}

export function Lista({ lineas, color = COLOR.tintaSuave }: { lineas: string[]; color?: string }) {
  return (
    <ul style={{ margin: 0, padding: 0, listStyle: "none", color }}>
      {lineas.map((l) => (
        <li key={l} style={{ marginTop: 2 }}>
          {l}
        </li>
      ))}
    </ul>
  );
}

/** Marca de agua de la vista previa no pagada (RF-12). Se repite en diagonal sobre toda la hoja. */
export function MarcaDeAgua() {
  const filas = Array.from({ length: 9 }, (_, i) => i);
  return (
    <div
      aria-hidden="true"
      data-marca-de-agua=""
      style={{
        position: "absolute",
        inset: -200,
        pointerEvents: "none",
        userSelect: "none",
        transform: "rotate(-30deg)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-around",
        opacity: 0.13,
        color: COLOR.navy,
        fontSize: 30,
        fontWeight: 600,
        whiteSpace: "nowrap",
      }}
    >
      {filas.map((f) => (
        <div key={f} style={{ marginLeft: f % 2 === 0 ? 0 : -160 }}>
          {"Vista previa · InariMex    ".repeat(5)}
        </div>
      ))}
    </div>
  );
}
