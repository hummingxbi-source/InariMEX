import { unir } from "@inarimex/ui";
import { useFetcher } from "react-router";

// RF-37 · El corazón para guardar una vacante. Responde al instante (optimista) y, si la base no
// la deja guardar (ya cerró), regresa a como estaba.

export function BotonGuardar({
  vacanteId,
  guardada,
  titulo,
  className,
}: {
  vacanteId: string;
  guardada: boolean;
  titulo: string;
  className?: string;
}) {
  const fetcher = useFetcher<{ guardada: boolean }>();
  const pedido = fetcher.formData?.get("intento");
  const activa = pedido ? pedido === "guardar" : (fetcher.data?.guardada ?? guardada);
  return (
    <fetcher.Form
      method="post"
      action={`/candidato/vacantes/${vacanteId}/guardar`}
      className={className}
    >
      <input type="hidden" name="intento" value={activa ? "quitar" : "guardar"} />
      <button
        type="submit"
        aria-pressed={activa}
        aria-label={activa ? `Quitar ${titulo} de guardadas` : `Guardar ${titulo}`}
        className="flex size-11 items-center justify-center rounded-full text-orange-texto transition-colors hover:bg-orange-100"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width="24"
          height="24"
          className={unir("transition-transform", activa && "scale-110")}
          fill={activa ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        >
          <path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2Z" />
        </svg>
      </button>
    </fetcher.Form>
  );
}
