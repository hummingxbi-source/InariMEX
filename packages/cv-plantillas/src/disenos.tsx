import { Etiquetas, Experiencias, Formaciones, Foto, Lista, Seccion, Titulo } from "./piezas";
import type { DatosPlantilla } from "./tipos";

// Los 3 diseños fijos de RN-03, en una hoja A4. Estilos en plantillas.css.

function Extras({ datos, etiquetas }: { datos: DatosPlantilla; etiquetas: boolean }) {
  return (
    <>
      {datos.habilidades.length > 0 && (
        <Seccion titulo="Habilidades">
          {etiquetas ? (
            <Etiquetas textos={datos.habilidades} />
          ) : (
            <Lista lineas={datos.habilidades} />
          )}
        </Seccion>
      )}
      {datos.idiomas.length > 0 && (
        <Seccion titulo="Idiomas">
          <Lista lineas={datos.idiomas} />
        </Seccion>
      )}
      {datos.preferencias.length > 0 && (
        <Seccion titulo="Disponibilidad">
          <Lista lineas={datos.preferencias} />
        </Seccion>
      )}
    </>
  );
}

/** Clásico: una columna, sobrio. */
export function Clasico({ datos }: { datos: DatosPlantilla }) {
  return (
    <div className="cv-hoja cv-clasico">
      <header className="cv-encabezado">
        <Foto datos={datos} />
        <div>
          <Titulo datos={datos} />
          <p className="cv-contacto">{datos.contacto.join("  ·  ")}</p>
        </div>
      </header>
      {datos.resumen && (
        <Seccion titulo="Sobre mí">
          <p>{datos.resumen}</p>
        </Seccion>
      )}
      <Seccion titulo="Experiencia">
        <Experiencias datos={datos} />
      </Seccion>
      <Seccion titulo="Formación">
        <Formaciones datos={datos} />
      </Seccion>
      <Extras datos={datos} etiquetas />
    </div>
  );
}

/** Moderno: franja navy a la izquierda con foto, contacto y datos cortos. */
export function Moderno({ datos }: { datos: DatosPlantilla }) {
  return (
    <div className="cv-hoja cv-moderno">
      <aside className="cv-lateral">
        <Foto datos={datos} />
        <Seccion titulo="Contacto">
          <Lista lineas={datos.contacto} />
        </Seccion>
        <Extras datos={datos} etiquetas={false} />
      </aside>
      <main className="cv-principal">
        <Titulo datos={datos} />
        <div className="cv-raya" />
        {datos.resumen && (
          <Seccion titulo="Sobre mí">
            <p>{datos.resumen}</p>
          </Seccion>
        )}
        <Seccion titulo="Experiencia">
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
    <div className="cv-hoja cv-compacto">
      <header className="cv-encabezado">
        <Foto datos={datos} />
        <div>
          <Titulo datos={datos} />
        </div>
        <div className="cv-contacto">
          {datos.contacto.map((c) => (
            <div key={c}>{c}</div>
          ))}
        </div>
      </header>
      {datos.resumen && <p className="cv-resumen">{datos.resumen}</p>}
      <div className="cv-columnas">
        <div>
          <Seccion titulo="Experiencia">
            <Experiencias datos={datos} />
          </Seccion>
        </div>
        <div>
          <Seccion titulo="Formación">
            <Formaciones datos={datos} />
          </Seccion>
          <Extras datos={datos} etiquetas />
        </div>
      </div>
    </div>
  );
}
