import { describe, expect, it } from "vitest";
import {
  esquemaBorrarOtraCuenta,
  esquemaBuscarCuenta,
  esquemaEstadoCuenta,
  esquemaFiltrosBitacora,
  esquemaLlamada,
  esquemaMetas,
  esquemaModeracion,
  esquemaPausa,
  esquemaPersonaDeTerna,
  esquemaPesos,
  esquemaReporte,
  esquemaResolucion,
  esquemaRevision69b,
  esquemaSeguridad,
} from "./plataforma";

const base = {
  tipo: "organizacion",
  id: "e1000000-0000-4000-8000-000000000012",
  version: "7",
  resultado: "aprobada",
};

describe("esquemaResolucion", () => {
  it("aprobar no pide motivo", () => {
    expect(esquemaResolucion.parse(base).nota).toBe("");
  });

  it.each(["correccion_pedida", "rechazada"])(
    "%s pide motivo, y espacios no cuentan",
    (resultado) => {
      expect(esquemaResolucion.safeParse({ ...base, resultado, nota: "   " }).success).toBe(false);
      expect(esquemaResolucion.safeParse({ ...base, resultado, nota: "Falta el CP" }).success).toBe(
        true,
      );
    },
  );

  it("en una sucursal o un RFC no se pide corrección", () => {
    const datos = { ...base, resultado: "correccion_pedida", nota: "x" };
    expect(esquemaResolucion.safeParse({ ...datos, tipo: "sucursal" }).success).toBe(false);
    expect(esquemaResolucion.safeParse({ ...datos, tipo: "rfc" }).success).toBe(false);
  });
});

it("la llamada siempre lleva nota", () => {
  expect(esquemaLlamada.safeParse({ resultado: "aprobada", nota: "" }).success).toBe(false);
});

it("la revisión de la lista 69-B siempre lleva nota", () => {
  expect(esquemaRevision69b.safeParse({ nota: "  " }).success).toBe(false);
  expect(esquemaRevision69b.parse({ nota: " Ya lo aclaró " }).nota).toBe("Ya lo aclaró");
});

it("pausar o suspender pide motivo; reactivar no", () => {
  const desde = "normal";
  for (const estado of ["pausada", "suspendida"]) {
    expect(esquemaSeguridad.safeParse({ desde, estado, nota: " " }).success).toBe(false);
    expect(esquemaSeguridad.safeParse({ desde, estado, nota: "Reportes" }).success).toBe(true);
  }
  expect(esquemaSeguridad.safeParse({ desde: "pausada", estado: "normal" }).success).toBe(true);
  // El cierre lo pide el dueño, no el panel.
  expect(
    esquemaSeguridad.safeParse({ desde, estado: "cierre_solicitado", nota: "x" }).success,
  ).toBe(false);
});

it("una vacante o un cambio se aprueba sin motivo, pero no se regresa sin él", () => {
  const con = (resultado: string, nota: string) =>
    esquemaModeracion.safeParse({ version: "1", resultado, nota }).success;
  expect(con("aprobada", "")).toBe(true);
  expect(con("rechazada", " ")).toBe(false);
  expect(con("rechazada", "Aclara el horario")).toBe(true);
  expect(con("correccion_pedida", "x")).toBe(false);
});

it("administrar una cuenta siempre pide motivo, y borrarla además confirmar", () => {
  expect(esquemaEstadoCuenta.safeParse({ estado: "activo", nota: " " }).success).toBe(false);
  expect(esquemaEstadoCuenta.safeParse({ estado: "borrado", nota: "x" }).success).toBe(false);
  expect(esquemaEstadoCuenta.safeParse({ estado: "suspendido", nota: "x" }).success).toBe(true);
  expect(esquemaBorrarOtraCuenta.safeParse({ nota: "x" }).success).toBe(false);
  expect(esquemaBorrarOtraCuenta.safeParse({ nota: "x", confirmo: "on" }).success).toBe(true);
  expect(esquemaBuscarCuenta.safeParse({ buscar: " an " }).success).toBe(false);
});

it("los filtros de la bitácora ignoran lo que no sirve", () => {
  expect(
    esquemaFiltrosBitacora.parse({ tema: "otro", quien: "", desde: "2026-02-31", antes: "-1" }),
  ).toEqual({});
  const bien = { tema: "cuentas", quien: "app", desde: "2026-12-01", antes: "7" };
  expect(esquemaFiltrosBitacora.parse(bien)).toEqual({ ...bien, antes: 7 });
});

it("las metas del tablero son enteros de al menos 1", () => {
  expect(esquemaMetas.parse({ empresas: "3", candidatos: "50" })).toEqual({
    empresas: 3,
    candidatos: 50,
  });
  for (const malo of ["", "0", "1.5", "muchos", "9999999"]) {
    expect(esquemaMetas.safeParse({ empresas: malo, candidatos: "50" }).success).toBe(false);
  }
});

it("los pesos de la coincidencia son enteros de 0 a 100 y suman 100", () => {
  const pesos = {
    zona: "25",
    turno: "20",
    sueldo: "20",
    habilidades: "20",
    experiencia: "15",
    escolaridad: "0",
  };
  expect(esquemaPesos.parse(pesos)).toMatchObject({ zona: 25, experiencia: 15, escolaridad: 0 });
  const suma = esquemaPesos.safeParse({ ...pesos, escolaridad: "5" });
  expect(suma.error?.issues).toMatchObject([
    { path: [], message: "Deben sumar 100. Ahora suman 105." },
  ]);
  for (const malo of ["", "-5", "2.5", "101", "mucho"]) {
    const { error } = esquemaPesos.safeParse({ ...pesos, zona: malo });
    expect(error?.issues.map((i) => i.path)).toEqual([["zona"]]);
  }
});

it("un reporte lleva motivo y qué pasó; la fecha es opcional", () => {
  const reporte = { motivo: "dinero", relato: "  Me pidieron una cuota  ", ocurrio: "" };
  expect(esquemaReporte.parse(reporte)).toEqual({
    motivo: "dinero",
    relato: "Me pidieron una cuota",
    ocurrio: undefined,
  });
  for (const malo of [{ motivo: undefined }, { relato: "mal" }, { ocurrio: "ayer" }]) {
    expect(esquemaReporte.safeParse({ ...reporte, ...malo }).success).toBe(false);
  }
});

it("pausar por un reporte pide motivo; reactivar no", () => {
  const pausa = { que: "vacante", nota: " " };
  expect(esquemaPausa.safeParse({ ...pausa, estado: "pausada" }).success).toBe(false);
  expect(esquemaPausa.safeParse({ ...pausa, estado: "normal" }).success).toBe(true);
});

describe("persona de la terna", () => {
  const persona = { nombre: "Ana", resumen: "Diez años de experiencia", deAcuerdo: "on" };

  it("el correo se puede dejar vacío", () => {
    expect(esquemaPersonaDeTerna.parse({ ...persona, correo: "" }).correo).toBe("");
    expect(esquemaPersonaDeTerna.parse(persona).deAcuerdo).toBe(true);
  });

  it.each([
    [{ correo: "ana" }, "Escribe un correo válido, por ejemplo nombre@correo.com"],
    [{ deAcuerdo: undefined }, "Confirma que está de acuerdo en que la presentemos"],
  ])("rechaza %j con un mensaje claro", (malo, mensaje) => {
    const r = esquemaPersonaDeTerna.safeParse({ ...persona, ...malo });
    expect(r.error?.issues.map((i) => i.message)).toEqual([mensaje]);
  });
});
