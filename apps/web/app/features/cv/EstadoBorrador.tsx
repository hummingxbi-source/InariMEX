import { IconoAlerta, IconoInfo, IconoListo } from "@inarimex/ui";
import type { EstadoBorrador as Estado } from "./useBorrador";

const TEXTOS: Record<Exclude<Estado, "inactivo">, string> = {
  guardando: "Guardando…",
  guardado: "Guardado",
  sin_conexion: "Sin conexión. Lo que escribas se queda en tu celular y se guarda al volver.",
  recuperado: "Recuperamos lo que escribiste la última vez.",
  error: "No pudimos guardar. Lo intentamos de nuevo al salir del campo.",
};

/** Aviso pequeño del guardado automático. Lo lee el lector de pantalla sin interrumpir. */
export function EstadoBorrador({ estado }: { estado: Estado }) {
  return (
    <p aria-live="polite" className="flex min-h-6 items-center gap-1.5 text-sm text-ink-muted">
      {estado === "guardado" && <IconoListo tamano={16} className="text-cumple" />}
      {(estado === "sin_conexion" || estado === "recuperado") && <IconoInfo tamano={16} />}
      {estado === "error" && <IconoAlerta tamano={16} className="text-no-cumple" />}
      {estado !== "inactivo" && TEXTOS[estado]}
    </p>
  );
}
