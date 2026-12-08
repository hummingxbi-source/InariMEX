import { type FocusEvent, type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useFetcher } from "react-router";
import {
  borrarBorrador,
  escribirBorrador,
  iguales,
  leerBorrador,
  restaurar,
  valoresDe,
} from "./borrador";

export type EstadoBorrador =
  | "inactivo"
  | "guardando"
  | "guardado"
  | "sin_conexion"
  | "recuperado"
  | "error";

/**
 * Guardado del CV que no se pierde (RF-10).
 *
 * - modo "autoguardar" (pasos 1 y 4): al salir de un campo que cambió, se guarda en el servidor
 *   con `intencion=autoguardar`, que solo guarda los campos válidos.
 * - modo "cola" (agregar experiencia, estudios o curso): no se guarda a medias; si se envía sin
 *   conexión, se queda en el celular y se manda solo al volver la conexión.
 *
 * En los dos modos, lo escrito se copia al borrador local mientras se escribe.
 */
export function useBorrador({
  clave,
  modo,
  alRestaurar,
}: {
  clave: string;
  modo: "autoguardar" | "cola";
  /** Para que la pantalla sincronice su estado (contadores, campos que se ocultan) con el borrador. */
  alRestaurar?: (formulario: HTMLFormElement) => void;
}) {
  const formulario = useRef<HTMLFormElement>(null);
  const fetcher = useFetcher<{ ok?: true; error?: string }>();
  const [estado, setEstado] = useState<EstadoBorrador>("inactivo");
  const sucio = useRef(false);
  const ultimoEnviado = useRef<[string, string][] | null>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const enviar = useCallback(() => {
    const form = formulario.current;
    if (!form) return;
    const valores = valoresDe(form);
    ultimoEnviado.current = valores;
    const datos = new FormData(form);
    if (modo === "autoguardar") datos.set("intencion", "autoguardar");
    // Pide a la action una respuesta con datos en lugar de una redirección.
    datos.set("respuesta", "datos");
    setEstado("guardando");
    fetcher.submit(datos, { method: "post" });
  }, [fetcher, modo]);

  const guardarLocal = useCallback(
    (pendiente: boolean) => {
      const form = formulario.current;
      if (!form) return;
      escribirBorrador(clave, { valores: valoresDe(form), guardadoEn: Date.now(), pendiente });
    },
    [clave],
  );

  // Al aparecer el formulario: si hay borrador (se escribió sin conexión o se cerró la app), se
  // recupera. Va en una ref de función porque algunos formularios se muestran después.
  const restaurado = useRef(false);
  const alMontar = useCallback(
    (form: HTMLFormElement | null) => {
      formulario.current = form;
      if (!form || restaurado.current) return;
      restaurado.current = true;
      const borrador = leerBorrador(clave);
      if (!borrador) return;
      if (iguales(borrador.valores, valoresDe(form))) {
        borrarBorrador(clave);
        return;
      }
      restaurar(form, borrador.valores);
      alRestaurar?.(form);
      sucio.current = true;
      setEstado("recuperado");
      if (navigator.onLine && (modo === "autoguardar" || borrador.pendiente)) {
        // Después del render, para que la pantalla ya tenga el estado sincronizado.
        setTimeout(enviar, 0);
      }
    },
    [alRestaurar, clave, enviar, modo],
  );

  // Conexión: al perderla se avisa; al volver se manda lo pendiente.
  useEffect(() => {
    const alPerder = () => setEstado("sin_conexion");
    const alVolver = () => {
      const borrador = leerBorrador(clave);
      if (borrador?.pendiente || (modo === "autoguardar" && sucio.current)) enviar();
      else setEstado("inactivo");
    };
    window.addEventListener("offline", alPerder);
    window.addEventListener("online", alVolver);
    return () => {
      window.removeEventListener("offline", alPerder);
      window.removeEventListener("online", alVolver);
    };
  }, [clave, enviar, modo]);

  // Respuesta del servidor.
  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data) return;
    if (fetcher.data.ok) {
      const form = formulario.current;
      // Si escribió algo más mientras se guardaba, el borrador se queda.
      if (form && ultimoEnviado.current && iguales(ultimoEnviado.current, valoresDe(form))) {
        borrarBorrador(clave);
        sucio.current = false;
      }
      if (modo === "cola") form?.reset();
      setEstado("guardado");
    } else {
      setEstado("error");
    }
  }, [fetcher.state, fetcher.data, clave, modo]);

  useEffect(() => () => clearTimeout(temporizador.current), []);

  const props = {
    ref: alMontar,
    onInput: () => {
      sucio.current = true;
      clearTimeout(temporizador.current);
      temporizador.current = setTimeout(() => guardarLocal(false), 400);
    },
    onChange: () => {
      sucio.current = true;
      guardarLocal(false);
    },
    onBlur: (evento: FocusEvent<HTMLFormElement>) => {
      if (modo !== "autoguardar" || !sucio.current || !navigator.onLine) return;
      // Solo cuando el foco sale de un campo (no al pasar de un campo a otro botón del mismo form).
      const destino = evento.relatedTarget;
      if (destino instanceof HTMLButtonElement && destino.type === "submit") return;
      const form = formulario.current;
      if (form && ultimoEnviado.current && iguales(ultimoEnviado.current, valoresDe(form))) return;
      enviar();
    },
    onSubmit: (evento: FormEvent<HTMLFormElement>) => {
      if (!navigator.onLine) {
        evento.preventDefault();
        guardarLocal(true);
        setEstado("sin_conexion");
        return;
      }
      if (modo === "autoguardar") borrarBorrador(clave);
    },
  };

  return { props, estado, enviar };
}
