import { COLOR, hoja } from "./estilos";
import { Etiquetas, Experiencias, Formaciones, Foto, Lista, Seccion } from "./piezas";
import type { DatosPlantilla } from "./tipos";

// Los 3 diseños fijos de RN-03. Todos en una hoja A4; si el contenido no cabe, la vista previa
// avisa (lo mide el navegador, ver index.tsx).

function Titulo({ datos, color }: { datos: DatosPlantilla; color: string }) {
  return (
    <>
      <h1 style={{ margin: 0, fontSize: 30, fontWeight: 600, lineHeight: 1.15, color }}>
        {datos.nombre}
      </h1>
      {datos.puesto && (
        <p style={{ margin: "4px 0 0", fontSize: 16, color: COLOR.orangeTexto, fontWeight: 500 }}>
          {datos.puesto}
        </p>
      )}
    </>
  );
}

/** Clásico: una columna, sobrio. */
export function Clasico({ datos }: { datos: DatosPlantilla }) {
  return (
    <div style={{ ...hoja, padding: "56px 64px" }}>
      <header style={{ display: "flex", gap: 24, alignItems: "center" }}>
        <Foto datos={datos} tamano={96} />
        <div>
          <Titulo datos={datos} color={COLOR.navy} />
          <p style={{ margin: "8px 0 0", color: COLOR.tintaSuave }}>
            {datos.contacto.join("  ·  ")}
          </p>
        </div>
      </header>
      {datos.resumen && (
        <Seccion titulo="Sobre mí" espacio={28}>
          <p style={{ margin: 0 }}>{datos.resumen}</p>
        </Seccion>
      )}
      <Seccion titulo="Experiencia" espacio={datos.resumen ? 18 : 28}>
        <Experiencias datos={datos} />
      </Seccion>
      <Seccion titulo="Formación">
        <Formaciones datos={datos} />
      </Seccion>
      {datos.habilidades.length > 0 && (
        <Seccion titulo="Habilidades">
          <Etiquetas textos={datos.habilidades} fondo={COLOR.sky100} color={COLOR.navy} />
        </Seccion>
      )}
      <div style={{ display: "flex", gap: 32 }}>
        {datos.idiomas.length > 0 && (
          <div style={{ flex: 1 }}>
            <Seccion titulo="Idiomas">
              <Lista lineas={datos.idiomas} />
            </Seccion>
          </div>
        )}
        {datos.preferencias.length > 0 && (
          <div style={{ flex: 1 }}>
            <Seccion titulo="Disponibilidad">
              <Lista lineas={datos.preferencias} />
            </Seccion>
          </div>
        )}
      </div>
    </div>
  );
}

/** Moderno: franja navy a la izquierda con foto, contacto y datos cortos. */
export function Moderno({ datos }: { datos: DatosPlantilla }) {
  return (
    <div style={{ ...hoja, display: "flex" }}>
      <aside
        style={{
          width: 250,
          flexShrink: 0,
          background: COLOR.navy,
          color: COLOR.sky100,
          padding: "56px 28px",
          boxSizing: "border-box",
        }}
      >
        <Foto datos={datos} tamano={120} fondo={COLOR.orange} color={COLOR.navy900} />
        <Seccion titulo="Contacto" color={COLOR.orange} linea={false} espacio={32}>
          <Lista lineas={datos.contacto} color={COLOR.sky100} />
        </Seccion>
        {datos.habilidades.length > 0 && (
          <Seccion titulo="Habilidades" color={COLOR.orange} linea={false}>
            <Lista lineas={datos.habilidades} color={COLOR.sky100} />
          </Seccion>
        )}
        {datos.idiomas.length > 0 && (
          <Seccion titulo="Idiomas" color={COLOR.orange} linea={false}>
            <Lista lineas={datos.idiomas} color={COLOR.sky100} />
          </Seccion>
        )}
        {datos.preferencias.length > 0 && (
          <Seccion titulo="Disponibilidad" color={COLOR.orange} linea={false}>
            <Lista lineas={datos.preferencias} color={COLOR.sky100} />
          </Seccion>
        )}
      </aside>
      <main style={{ flex: 1, padding: "56px 44px" }}>
        <Titulo datos={datos} color={COLOR.navy} />
        <div
          style={{ width: 48, height: 4, background: COLOR.orange, marginTop: 14, borderRadius: 2 }}
        />
        {datos.resumen && (
          <Seccion titulo="Sobre mí" espacio={24}>
            <p style={{ margin: 0 }}>{datos.resumen}</p>
          </Seccion>
        )}
        <Seccion titulo="Experiencia" espacio={24}>
          <Experiencias datos={datos} />
        </Seccion>
        <Seccion titulo="Formación">
          <Formaciones datos={datos} />
        </Seccion>
      </main>
    </div>
  );
}

/** Compacto: letra más chica y dos columnas para quien tiene mucha experiencia. */
export function Compacto({ datos }: { datos: DatosPlantilla }) {
  return (
    <div style={{ ...hoja, fontSize: 12, padding: "40px 48px" }}>
      <header
        style={{
          display: "flex",
          gap: 18,
          alignItems: "center",
          paddingBottom: 14,
          borderBottom: `2px solid ${COLOR.navy}`,
        }}
      >
        <Foto datos={datos} tamano={64} />
        <div style={{ flex: 1 }}>
          <Titulo datos={datos} color={COLOR.navy} />
        </div>
        <div style={{ textAlign: "right", color: COLOR.tintaSuave }}>
          {datos.contacto.map((c) => (
            <div key={c}>{c}</div>
          ))}
        </div>
      </header>
      {datos.resumen && <p style={{ margin: "12px 0 0" }}>{datos.resumen}</p>}
      <div style={{ display: "flex", gap: 32 }}>
        <div style={{ flex: 3 }}>
          <Seccion titulo="Experiencia" espacio={14}>
            <Experiencias datos={datos} compacto />
          </Seccion>
        </div>
        <div style={{ flex: 2 }}>
          <Seccion titulo="Formación" espacio={14}>
            <Formaciones datos={datos} />
          </Seccion>
          {datos.habilidades.length > 0 && (
            <Seccion titulo="Habilidades" espacio={14}>
              <Etiquetas textos={datos.habilidades} fondo={COLOR.sky100} color={COLOR.navy} />
            </Seccion>
          )}
          {datos.idiomas.length > 0 && (
            <Seccion titulo="Idiomas" espacio={14}>
              <Lista lineas={datos.idiomas} />
            </Seccion>
          )}
          {datos.preferencias.length > 0 && (
            <Seccion titulo="Disponibilidad" espacio={14}>
              <Lista lineas={datos.preferencias} />
            </Seccion>
          )}
        </div>
      </div>
    </div>
  );
}
