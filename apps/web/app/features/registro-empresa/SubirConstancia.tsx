import { IconoAlerta, IconoListo, unir } from "@inarimex/ui";
import { useId, useState } from "react";

const DIEZ_MB = 10 * 1024 * 1024;

const peso = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

/** Campo para la Constancia de Situación Fiscal: PDF o foto. El servidor revisa tipo y tamaño. */
export function SubirConstancia({
  guardada,
  error,
}: {
  guardada: boolean;
  error?: string | undefined;
}) {
  const id = useId();
  const [archivo, setArchivo] = useState<{ nombre: string; bytes: number } | null>(null);
  const pesado = archivo !== null && archivo.bytes > DIEZ_MB;
  const mensaje = pesado ? "El archivo pesa más de 10 MB. Sube uno más ligero." : error;
  const lista = (archivo !== null && !pesado) || (guardada && !archivo);

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-ink-soft">Constancia de Situación Fiscal</span>
      <label
        htmlFor={id}
        className={unir(
          "flex min-h-20 cursor-pointer items-center gap-3 rounded-campo border bg-paper-2 px-4 py-3",
          "hover:border-sky-300 has-focus-visible:outline-3 has-focus-visible:outline-sky-500",
          lista ? "border-navy" : "border-dashed",
          mensaje ? "border-orange-texto" : !lista && "border-sky-300",
        )}
      >
        {lista && <IconoListo tamano={22} className="shrink-0 text-navy" />}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-semibold text-navy">
            {archivo ? archivo.nombre : guardada ? "Constancia guardada" : "Subir archivo o foto"}
          </span>
          <span className="text-sm text-ink-muted">
            {archivo
              ? peso(archivo.bytes)
              : guardada
                ? "Puedes cambiarla antes de enviar"
                : "PDF, JPG o PNG de hasta 10 MB"}
          </span>
        </span>
        {lista && <span className="shrink-0 text-sm text-sky-600 underline">Cambiar</span>}
        <input
          id={id}
          type="file"
          name="constancia"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          aria-label="Constancia de Situación Fiscal, en PDF o foto"
          aria-invalid={mensaje ? true : undefined}
          aria-describedby={mensaje ? `${id}-error` : undefined}
          onChange={(e) => {
            const elegido = e.currentTarget.files?.[0];
            setArchivo(elegido ? { nombre: elegido.name, bytes: elegido.size } : null);
          }}
          className="sr-only"
        />
      </label>
      {mensaje && (
        <p
          id={`${id}-error`}
          className="flex items-center gap-1.5 text-sm font-semibold text-orange-texto"
        >
          <IconoAlerta tamano={16} className="shrink-0" />
          {mensaje}
        </p>
      )}
      {guardada && !archivo && (
        <a
          href="/empresa/verificacion/constancia"
          className="inline-flex min-h-11 items-center self-start text-sm text-sky-600 underline-offset-4 hover:underline"
        >
          Descargar la que guardé
        </a>
      )}
    </div>
  );
}
