import { clasesBoton } from "@inarimex/ui";
import { useState } from "react";

/**
 * RF-99 · Compartir con alguien de confianza: abre el menú del celular y, si no hay, copia el texto. Si
 * tampoco se puede copiar, el texto queda a la vista.
 */
export function Compartir({ texto }: { texto: string }) {
  const [resultado, setResultado] = useState<"copiado" | "a_mano" | null>(null);

  async function compartir() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "Mi entrevista de trabajo", text: texto });
        return;
      } catch (error) {
        // Cerró el menú sin elegir a nadie: no pasó nada.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(texto);
      setResultado("copiado");
    } catch {
      setResultado("a_mano");
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={compartir} className={clasesBoton("contorno", true)}>
        Compartir con alguien de confianza
      </button>
      <p role="status" className="text-sm text-ink-soft empty:hidden">
        {resultado === "copiado" && "Copiado. Pégalo en un mensaje para alguien de confianza."}
        {resultado === "a_mano" && "Copia estos datos y mándalos a alguien de confianza:"}
      </p>
      {resultado === "a_mano" && (
        <p className="rounded-campo border border-mist bg-paper p-3 text-sm whitespace-pre-line text-navy select-all">
          {texto}
        </p>
      )}
    </div>
  );
}
