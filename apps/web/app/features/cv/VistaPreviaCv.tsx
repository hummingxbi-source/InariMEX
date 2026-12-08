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
 * de agua y no se imprime (la regla @media print la oculta). Avisa si el contenido pasa de 2
 * hojas (RN-03).
 */
export function VistaPreviaCv({ datos, diseno }: { datos: DatosPlantilla; diseno: DisenoCv }) {
  const marco = useRef<HTMLElement>(null);
  const hoja = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(0.45);
  const [alto, setAlto] = useState(ALTO_A4);

  useLayoutEffect(() => {
    const medir = () => {
      if (marco.current) setEscala(Math.min(1, marco.current.clientWidth / ANCHO_A4));
      if (hoja.current) setAlto(Math.max(ALTO_A4, hoja.current.offsetHeight));
    };
    medir();
    const observador = new ResizeObserver(medir);
    if (marco.current) observador.observe(marco.current);
    if (hoja.current) observador.observe(hoja.current);
    return () => observador.disconnect();
  }, []);

  const paginas = Math.ceil(alto / ALTO_A4 - 0.02);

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
        className="w-full overflow-hidden rounded-campo border border-mist bg-sky-100 print:hidden"
        style={{ height: alto * escala }}
        onContextMenu={(evento) => evento.preventDefault()}
      >
        <div
          ref={hoja}
          className="origin-top-left select-none"
          style={{ width: ANCHO_A4, transform: `scale(${escala})` }}
        >
          <PlantillaCv datos={datos} diseno={diseno} marcaDeAgua />
        </div>
      </section>
      <p className="hidden print:block">
        La vista previa no se imprime. Descarga tu CV en PDF desde InariMex.
      </p>
    </div>
  );
}
