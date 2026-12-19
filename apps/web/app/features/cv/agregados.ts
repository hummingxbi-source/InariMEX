import { useEffect, useRef, useState } from "react";

/**
 * Cuando aparece un renglón nuevo en una lista (experiencia, estudios, curso), devuelve un
 * mensaje que dice qué se agregó. Sirve para confirmar y para invitar a agregar otro.
 */
export function useAgregado<T extends { id: string }>(
  lista: T[],
  describir: (renglon: T) => string,
): string | null {
  const vistos = useRef<Set<string> | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  useEffect(() => {
    const ids = new Set(lista.map((r) => r.id));
    if (vistos.current) {
      const nuevo = lista.find((r) => !vistos.current?.has(r.id));
      if (nuevo) setMensaje(describir(nuevo));
      else if (ids.size < vistos.current.size) setMensaje(null);
    }
    vistos.current = ids;
  }, [lista, describir]);

  return mensaje;
}

/** Verdadero si la persona escribió algo en el formulario (sin contar campos ocultos). */
export function tieneDatos(formulario: HTMLFormElement | null): boolean {
  if (!formulario) return false;
  return Array.from(formulario.elements).some((el) => {
    if (el instanceof HTMLInputElement) {
      if (el.type === "hidden" || el.type === "file") return false;
      if (el.type === "checkbox" || el.type === "radio") return false;
      return el.value.trim() !== "";
    }
    if (el instanceof HTMLTextAreaElement) return el.value.trim() !== "";
    if (el instanceof HTMLSelectElement) return el.value !== "";
    return false;
  });
}
