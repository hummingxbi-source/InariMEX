import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  borrarBorrador,
  escribirBorrador,
  leerBorrador,
  limpiarBorradores,
  PREFIJO_BORRADOR,
  ponerValores,
  primerBorrador,
  valoresDe,
} from "./borrador";

const DIA = 86_400_000;

/** localStorage de mentira: las llaves son propiedades, igual que en el navegador. */
function almacen(): Record<string, string> {
  const datos = Object.create({
    getItem(this: Record<string, string>, k: string) {
      return this[k] ?? null;
    },
    setItem(this: Record<string, string>, k: string, v: string) {
      this[k] = v;
    },
    removeItem(this: Record<string, string>, k: string) {
      delete this[k];
    },
  });
  vi.stubGlobal("localStorage", datos);
  return datos;
}

/** Campo de mentira. El `value` vive en el prototipo, como en el navegador. */
class Campo {
  eventos: string[] = [];
  constructor(
    public tagName: string,
    public type: string,
    public name: string,
    private valor = "",
    public checked = false,
  ) {}
  get value() {
    return this.valor;
  }
  set value(v: string) {
    this.valor = v;
  }
  dispatchEvent(evento: Event) {
    this.eventos.push(evento.type);
    return true;
  }
  click() {
    this.checked = this.type === "radio" ? true : !this.checked;
    this.eventos.push("click");
  }
}
const formulario = (...elements: Campo[]) => ({ elements }) as unknown as HTMLFormElement;

let guardado: Record<string, string>;
beforeEach(() => {
  guardado = almacen();
});

describe("el borrador en el dispositivo", () => {
  it("se escribe, se lee y se borra", () => {
    escribirBorrador("ana:datos", [["nombre", "Ana"]]);
    expect(leerBorrador("ana:datos")).toEqual([["nombre", "Ana"]]);
    expect(leerBorrador("bety:datos")).toBeNull();
    borrarBorrador("ana:datos");
    expect(leerBorrador("ana:datos")).toBeNull();
  });

  it("si lo guardado está dañado, es como si no hubiera", () => {
    for (const malo of ["{", "null", "[]", '{"valores":1,"en":1}']) {
      guardado[`${PREFIJO_BORRADOR}ana:datos`] = malo;
      expect(leerBorrador("ana:datos")).toBeNull();
    }
  });

  it("sin almacenamiento (modo privado) no truena", () => {
    vi.stubGlobal("localStorage", undefined);
    expect(() => escribirBorrador("ana:datos", [])).not.toThrow();
    expect(leerBorrador("ana:datos")).toBeNull();
    expect(() => limpiarBorradores(null)).not.toThrow();
  });

  it("limpia los vencidos y los de otra cuenta, y no toca lo demás", () => {
    const hoy = 100 * DIA;
    escribirBorrador("ana:datos", [], hoy - 6 * DIA);
    escribirBorrador("ana:puesto", [], hoy - 8 * DIA);
    escribirBorrador("bety:datos", [], hoy);
    guardado["inarimex:ultimo-correo"] = "ana@prueba.test";
    limpiarBorradores("ana", hoy);
    expect(Object.keys(guardado)).toEqual([
      `${PREFIJO_BORRADOR}ana:datos`,
      "inarimex:ultimo-correo",
    ]);
    // Al salir de la cuenta no queda ninguno.
    limpiarBorradores(null, hoy);
    expect(Object.keys(guardado)).toEqual(["inarimex:ultimo-correo"]);
  });

  it("dice en qué formulario quedó algo", () => {
    expect(primerBorrador("ana", ["datos", "puesto"])).toBeNull();
    escribirBorrador("ana:puesto", [["resumen", "Hola"]]);
    expect(primerBorrador("ana", ["datos", "puesto"])).toBe("puesto");
    expect(primerBorrador("bety", ["datos", "puesto"])).toBeNull();
  });
});

describe("leer y poner el formulario", () => {
  it("no copia campos ocultos, archivos, contraseñas ni botones", () => {
    const form = formulario(
      new Campo("INPUT", "hidden", "intencion", "agregar"),
      new Campo("INPUT", "file", "foto", "x"),
      new Campo("INPUT", "password", "clave", "x"),
      new Campo("BUTTON", "submit", "b", "x"),
      new Campo("INPUT", "text", "nombre", "Ana"),
      new Campo("INPUT", "checkbox", "turnos", "matutino", true),
      new Campo("INPUT", "checkbox", "turnos", "nocturno"),
      new Campo("SELECT", "select-one", "grado", "tecnico"),
    );
    expect(valoresDe(form)).toEqual([
      ["nombre", "Ana"],
      ["turnos", "matutino"],
      ["grado", "tecnico"],
    ]);
  });

  it("pone cada valor y avisa como si lo escribiera la persona", () => {
    const nombre = new Campo("INPUT", "text", "nombre", "");
    const grado = new Campo("SELECT", "select-one", "grado", "");
    const manana = new Campo("INPUT", "checkbox", "turnos", "matutino", true);
    const noche = new Campo("INPUT", "checkbox", "turnos", "nocturno");
    const radio = new Campo("INPUT", "radio", "disponibilidad", "inmediata");
    const form = formulario(nombre, grado, manana, noche, radio);
    const valores: [string, string][] = [
      ["nombre", "Ana"],
      ["grado", "tecnico"],
      ["turnos", "nocturno"],
      ["disponibilidad", "inmediata"],
    ];
    expect(ponerValores(form, valores)).toBe(true);
    expect(valoresDe(form)).toEqual(valores);
    expect([nombre, grado, manana, noche, radio].map((c) => c.eventos.join())).toEqual([
      "input",
      "change",
      "click",
      "click",
      "click",
    ]);
    // La segunda vez ya no hay nada que cambiar.
    expect(ponerValores(form, valores)).toBe(false);
  });

  it("deja en paz un campo que el borrador no conoce", () => {
    const fin = new Campo("INPUT", "month", "fin", "2026-01");
    expect(ponerValores(formulario(fin), [["puesto", "Mesera"]])).toBe(false);
    expect(fin.value).toBe("2026-01");
  });
});
