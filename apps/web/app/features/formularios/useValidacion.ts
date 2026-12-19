import {
  type ChangeEvent,
  type FocusEvent,
  type FormEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import type { z } from "zod";
import { erroresDe, leerFormulario, type Valores } from "./errores";

type Campos = Record<string, string>;
type Respuesta = { campos?: Campos | undefined } | undefined;
type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const esControl = (e: unknown): e is Control =>
  e instanceof HTMLInputElement ||
  e instanceof HTMLSelectElement ||
  e instanceof HTMLTextAreaElement;

const esOpcion = (c: Control) =>
  c instanceof HTMLInputElement && (c.type === "radio" || c.type === "checkbox");

/** Sacudida corta: dice "aquí" sin regañar. Con "reducir movimiento" no se mueve. */
function sacudir(control: Control) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const que =
    (esOpcion(control) && control.closest("fieldset")) ||
    (control.type === "file" && control.closest("label")) ||
    control;
  que.animate(
    [0, -6, 5, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
    { duration: 280, easing: "ease-out" },
  );
}

/**
 * Errores mientras se llena un formulario, con el mismo esquema que usa el servidor:
 *   - al salir de un campo en el que ya escribiste, dice qué corregir y el campo vibra;
 *   - al corregirlo, el error se quita en ese momento, sin esperar a salir;
 *   - un campo vacío que solo se recorrió no se marca hasta enviar;
 *   - al enviar, marca todo y lleva al primero.
 * El servidor vuelve a validar siempre.
 */
export function useValidacion(
  esquema: z.ZodType,
  respuesta: Respuesta,
  {
    listas = [],
    libre,
  }: {
    /** Campos que aceptan varios valores. */
    listas?: readonly string[];
    /** Deja pasar el envío sin revisar (por ejemplo, "Guardar y salir" sin escribir nada). */
    libre?: (intento: string, valores: Valores) => boolean;
  } = {},
) {
  const form = useRef<HTMLFormElement>(null);
  const tocados = useRef(new Set<string>());
  const presionando = useRef(false);
  const [errores, setErrores] = useState<Campos>(respuesta?.campos ?? {});
  const [bien, setBien] = useState<ReadonlySet<string>>(new Set());
  // Errores que el navegador no puede comprobar (un RFC ya registrado): duran hasta cambiar ese campo.
  const delServidor = useRef(new Set<string>());

  const leer = () => (form.current ? leerFormulario(new FormData(form.current), listas) : {});
  const revisar = () => erroresDe(esquema, leer());
  const buscar = (nombre: string): Control | null => {
    const e = form.current?.elements.namedItem(nombre);
    const control = e instanceof RadioNodeList ? e[0] : e;
    return esControl(control) ? control : null;
  };

  function marcarTodos(campos: Campos) {
    setErrores(campos);
    const controles = Object.keys(campos).flatMap((n) => buscar(n) ?? []);
    for (const c of controles) {
      const cerrado = c.closest("details");
      if (cerrado) cerrado.open = true;
      sacudir(c);
    }
    const primero = [...(form.current?.elements ?? [])].find(
      (e) => esControl(e) && controles.includes(e),
    );
    if (primero instanceof HTMLElement) primero.focus();
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: solo cuando llega otra respuesta
  useEffect(() => {
    const campos = respuesta?.campos ?? {};
    const propios = revisar();
    delServidor.current = new Set(Object.keys(campos).filter((c) => !propios[c]));
    if (Object.keys(campos).length > 0) marcarTodos(campos);
  }, [respuesta]);

  // Si el dedo o el ratón ya bajó sobre un botón, se espera a que lo suelte: el mensaje empuja la
  // página y el clic caería en otro lado.
  function alSoltar(hacer: () => void) {
    if (!presionando.current) return hacer();
    window.addEventListener("pointerup", () => setTimeout(hacer), { once: true });
  }
  function alPresionar() {
    presionando.current = true;
    const soltar = () => {
      presionando.current = false;
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", soltar);
    };
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", soltar);
  }

  function alCambiar({ target }: ChangeEvent<HTMLFormElement>) {
    if (!esControl(target) || !target.name) return;
    const { name } = target;
    tocados.current.add(name);
    delServidor.current.delete(name);
    setBien((antes) => new Set([...antes].filter((n) => n !== name)));
    if (Object.keys(errores).length === 0) return;
    // Corregir uno puede arreglar otro: subir el sueldo mínimo cambia si el máximo está bien.
    const ahora = revisar();
    const quedan: Campos = {};
    for (const [campo, mensaje] of Object.entries(errores)) {
      if (ahora[campo]) quedan[campo] = ahora[campo];
      else if (delServidor.current.has(campo)) quedan[campo] = mensaje;
    }
    setErrores(quedan);
  }

  function alSalir({ target }: FocusEvent<HTMLFormElement>) {
    if (!esControl(target) || esOpcion(target) || !tocados.current.has(target.name)) return;
    alSoltar(() => {
      const ahora = revisar();
      const mensaje = ahora[target.name];
      const nuevos: Campos = { ...errores };
      for (const campo of tocados.current) {
        if (ahora[campo]) nuevos[campo] = ahora[campo];
        else if (!delServidor.current.has(campo)) delete nuevos[campo];
      }
      setErrores(nuevos);
      if (mensaje && mensaje !== errores[target.name]) sacudir(target);
      if (!mensaje && target.value.trim()) setBien((antes) => new Set(antes).add(target.name));
    });
  }

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    const boton = (evento.nativeEvent as SubmitEvent).submitter;
    const intento = boton instanceof HTMLButtonElement ? boton.value : "";
    if (libre?.(intento, leer())) return;
    const campos = revisar();
    if (Object.keys(campos).length === 0) return;
    evento.preventDefault();
    marcarTodos(campos);
  }

  return {
    errores,
    /** Nombre, error y palomita de un campo: `<Campo {...campo("rfc")} />`. */
    campo: (name: string) => ({
      name,
      error: errores[name],
      correcto: bien.has(name) && !errores[name],
    }),
    formulario: {
      ref: form,
      noValidate: true,
      onPointerDownCapture: alPresionar,
      onChange: alCambiar,
      onBlur: alSalir,
      onSubmit: alEnviar,
    },
  };
}
