import { Aviso, Boton } from "@inarimex/ui";
import { Form } from "react-router";
import { AreaTexto } from "../formularios/AreaTexto";
import { type Opcion, Opciones } from "../formularios/Opciones";
import { type EstadoSeguridad, fechaHora, NOMBRE_SEGURIDAD } from "./textos";

const PAUSAR: Opcion = {
  valor: "pausada",
  texto: "Pausar",
  detalle:
    "Mientras revisas algo. Sus vacantes se ocultan, no ve a sus postulantes y a quien tiene entrevista le aviso que no vaya",
};
const SUSPENDER: Opcion = {
  valor: "suspendida",
  texto: "Suspender",
  detalle: "Por algo grave ya comprobado. Tampoco puede cerrar su cuenta",
};
const REACTIVAR: Opcion = {
  valor: "normal",
  texto: "Reactivar",
  detalle: "Sus vacantes vuelven y recuperan los días que estuvieron ocultas",
};

/** Los pasos que acepta la base desde cada estado (EMPRESA-CIERRE 3.3). */
const OPCIONES: Record<EstadoSeguridad, Opcion[]> = {
  normal: [PAUSAR, SUSPENDER],
  pausada: [REACTIVAR, SUSPENDER],
  suspendida: [REACTIVAR],
  cierre_solicitado: [
    { valor: "normal", texto: "Cancelar el cierre", detalle: "La cuenta sigue abierta" },
    SUSPENDER,
  ],
};

type Props = {
  estado: EstadoSeguridad;
  eventos: { id: number; estado: string; motivo: string | null; fecha: string }[];
  errores?: { error?: string; campos?: Record<string, string | undefined> } | undefined;
  guardando: boolean;
};

/** Pausar, suspender o reactivar la empresa completa. Plegado mientras esté activa. */
export function Seguridad({ estado, eventos, errores, guardando }: Props) {
  const activa = estado === "normal";
  return (
    <details
      open={!activa || !!errores}
      className="rounded-tarjeta border border-mist bg-paper-2 p-4 sm:px-6"
    >
      <summary className="min-h-11 cursor-pointer content-center font-semibold text-navy">
        {activa ? "Pausar o suspender" : `Cuenta: ${NOMBRE_SEGURIDAD[estado].toLowerCase()}`}
      </summary>
      <Form
        key={eventos[0]?.id}
        method="post"
        noValidate
        className="mt-4 flex flex-col items-start gap-5 [&>*]:w-full"
      >
        {errores?.error && !errores.campos?.estado && !errores.campos?.nota && (
          <Aviso tono="error">{errores.error}</Aviso>
        )}
        <input type="hidden" name="intento" value="seguridad" />
        <input type="hidden" name="desde" value={estado} />
        <Opciones
          leyenda="¿Qué quieres hacer?"
          nombre="estado"
          opciones={OPCIONES[estado]}
          marcadas={[]}
          error={errores?.campos?.estado}
        />
        <AreaTexto
          etiqueta="Motivo"
          ayuda={`${activa ? "" : "Para reactivar es opcional. "}Le llega a la empresa: no digas quién la reportó.`}
          name="nota"
          rows={2}
          maximo={500}
          error={errores?.campos?.nota}
        />
        <Boton type="submit" variante="contorno" cargando={guardando}>
          Guardar cambio
        </Boton>
      </Form>
      {eventos.length > 0 && (
        <ul className="mt-6 flex flex-col divide-y divide-mist">
          {eventos.map((e) => (
            <li key={e.id} className="py-3">
              <p className="font-medium text-navy">
                {NOMBRE_SEGURIDAD[e.estado as EstadoSeguridad] ?? e.estado}
              </p>
              {e.motivo && <p className="break-words text-ink-soft">{e.motivo}</p>}
              <p className="text-sm text-ink-muted">{fechaHora(e.fecha)}</p>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
