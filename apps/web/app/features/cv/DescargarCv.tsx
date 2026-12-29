import { clasesBoton } from "@inarimex/ui";
import { Link } from "react-router";
import { diaLargo, precio, rutaDelArchivo } from "./descarga-textos";

/** Qué se puede hacer con el CV que se está viendo. Lo decide el servidor (`EstadoDeDescarga`). */
export type Descarga =
  | { tipo: "apagada" }
  | { tipo: "por_pagar"; centavos: number; dias: number }
  | { tipo: "en_proceso"; compraId: string }
  | { tipo: "lista"; compraId: string; hasta: string };

/**
 * RF-13 · El botón para descargar el CV, en Mi CV. Con el CV completo es el principal de la pantalla.
 */
export function DescargarCv({ descarga }: { descarga: Descarga }) {
  if (descarga.tipo === "apagada") {
    return (
      <p className="text-ink-soft">Muy pronto vas a poder descargar tu CV en PDF desde aquí.</p>
    );
  }
  if (descarga.tipo === "lista") {
    return (
      <div className="flex flex-col gap-2">
        <EnlaceDelArchivo compraId={descarga.compraId} />
        <p className="text-sm text-ink-soft">
          Ya lo pagaste. Puedes descargarlo hasta el {diaLargo(descarga.hasta)}; si cambias tu CV,
          la versión nueva se paga aparte.
        </p>
      </div>
    );
  }
  if (descarga.tipo === "en_proceso") {
    return (
      <div className="flex flex-col gap-2">
        <Link
          to={`/candidato/cv/compras/${descarga.compraId}`}
          className={clasesBoton("principal", true)}
        >
          Ver mi pago en proceso
        </Link>
        <p className="text-sm text-ink-soft">Cuando quede tu pago, aquí mismo lo descargas.</p>
      </div>
    );
  }
  return (
    <Link to="/candidato/cv/pdf" className={clasesBoton("principal", true)}>
      Descargar PDF · {descarga.centavos === 0 ? "Gratis" : precio(descarga.centavos)}
    </Link>
  );
}

/** Enlace normal y no `Link`: contesta un archivo, no una pantalla. */
export function EnlaceDelArchivo({ compraId }: { compraId: string }) {
  return (
    <a href={rutaDelArchivo(compraId)} download className={clasesBoton("principal", true)}>
      Descargar PDF
    </a>
  );
}
