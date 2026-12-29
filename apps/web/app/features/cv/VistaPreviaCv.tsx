import {
  ALTO_A4,
  ANCHO_A4,
  type DatosPlantilla,
  type DisenoCv,
  PlantillaCv,
} from "@inarimex/cv-plantillas";
import { Aviso } from "@inarimex/ui";
import { useLayoutEffect, useRef, useState } from "react";

/**
 * Vista previa A4 del CV (RF-12). Es HTML, no PDF: se escala al ancho de la pantalla, lleva marca
 * de agua mientras esa versión no se pague y no se imprime. Avisa si el contenido pasa de 2 hojas (RN-03).
 *
 * La escala y el alto se aplican con JavaScript sobre el elemento (CSSOM), no con `style=""` en el
 * HTML: la CSP de la app (style-src 'self') bloquea los estilos en línea. Antes de que cargue el
 * JavaScript, las clases dejan la hoja a una escala de celular de 360 px.
 */
export function VistaPreviaCv({
  datos,
  diseno,
  pagada = false,
}: {
  datos: DatosPlantilla;
  diseno: DisenoCv;
  /** Ya pagó esta versión y la puede descargar (RF-13): se ve sin marca de agua. */
  pagada?: boolean;
}) {
  const marco = useRef<HTMLElement>(null);
  const hoja = useRef<HTMLDivElement>(null);
  const [paginas, setPaginas] = useState(1);

  useLayoutEffect(() => {
    const medir = () => {
      if (!marco.current || !hoja.current) return;
      const escala = Math.min(1, marco.current.clientWidth / ANCHO_A4);
      const alto = Math.max(ALTO_A4, hoja.current.offsetHeight);
      hoja.current.style.scale = String(escala);
      marco.current.style.height = `${alto * escala}px`;
      setPaginas(Math.ceil(alto / ALTO_A4 - 0.02));
    };
    medir();
    const observador = new ResizeObserver(medir);
    if (marco.current) observador.observe(marco.current);
    if (hoja.current) observador.observe(hoja.current);
    return () => observador.disconnect();
  }, []);

  return (
    <div className="flex flex-col gap-3">
      {paginas > 2 && (
        <Aviso tono="info">
          Tu CV ocupa más de 2 hojas. Las empresas leen mejor un CV corto: prueba el diseño Compacto
          o resume tus actividades.
        </Aviso>
      )}
      <section
        ref={marco}
        aria-label="Vista previa de tu CV"
        className="aspect-[210/297] w-full overflow-hidden rounded-campo border border-mist bg-sky-100 print:hidden"
        onContextMenu={(evento) => evento.preventDefault()}
      >
        <div ref={hoja} className="w-[794px] origin-top-left scale-[0.41] select-none">
          <PlantillaCv datos={datos} diseno={diseno} marcaDeAgua={!pagada} />
        </div>
      </section>
      <p className="hidden print:block">
        La vista previa no se imprime. Descarga tu CV en PDF desde InariMex.
      </p>
    </div>
  );
}
