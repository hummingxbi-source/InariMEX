import { Aviso } from "@inarimex/ui";

/** Lo que pidió corregir InariMex. Se repite en cada paso, porque no sabemos a cuál se refiere. */
export function AvisoRevision({ estado, motivo }: { estado: string; motivo: string | null }) {
  if (!motivo || (estado !== "correccion_pedida" && estado !== "rechazada")) return null;
  return (
    <Aviso
      tono="atencion"
      titulo={
        estado === "rechazada" ? "Ya puedes volver a solicitar" : "Nos falta que corrijas algo"
      }
    >
      {estado === "rechazada" ? `La vez pasada no te verificamos por esto: ${motivo}` : motivo}
    </Aviso>
  );
}
