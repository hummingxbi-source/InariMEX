import { describe, expect, it } from "vitest";
import { enCalendario } from "./calendario";
import { armarCorreo, resumirAviso } from "./index";

const URL_APP = "https://app.prueba.test";
const POSTULACION = "0b9d8c7e-1a2b-4c3d-8e9f-a0b1c2d3e4f5";
const VACANTE = "1b9d8c7e-1a2b-4c3d-8e9f-a0b1c2d3e4f5";
const ENTREVISTA = "2b9d8c7e-1a2b-4c3d-8e9f-a0b1c2d3e4f5";
const datos = {
  id: POSTULACION,
  entrevista: ENTREVISTA,
  vacante: VACANTE,
  titulo: "Enfermería",
  empresa: "Clínica Prueba",
  para: "candidato",
  momento: "agendada",
  // 10:00 en el centro de México.
  inicia_en: "2027-01-05T16:00:00+00:00",
  duracion_min: 45,
  modalidad: "presencial",
  domicilio: "Calle Uno 1, Toluca, CP 50000",
  enlace: null,
  quien_recibe: "Laura Prueba",
  indicaciones: "Trae tu INE",
  confirmada: false,
  cambios: 0,
  emitido: "2026-12-27T18:00:00.123456+00:00",
};

function armar(cambios: object = {}) {
  const c = armarCorreo("entrevista", { ...datos, ...cambios }, URL_APP);
  if (!c) throw new Error("No se armó el correo");
  const calendario = c.adjuntos?.[0]?.contenido ?? "";
  // Sin los dobleces, para buscar textos completos.
  return { ...c, calendario, corrido: calendario.replaceAll("\r\n ", "") };
}

describe("correo de entrevista", () => {
  it("dice cuándo, dónde y con quién, y pide confirmar", () => {
    const c = armar();
    expect(c.asunto).toBe("Clínica Prueba te invita a una entrevista");
    expect(c.texto).toMatch(/martes,? 5 de enero.*10:00/);
    for (const dato of ["45 minutos", "Calle Uno 1", "Recibe: Laura Prueba", "Trae tu INE"]) {
      expect(c.texto).toContain(dato);
    }
    expect(c.texto).toContain("para confirmar o pedir otro horario");
    expect(c.texto).toContain("Nadie debe cobrarte");
    expect(c.texto).toContain(`${URL_APP}/candidato/postulaciones/${POSTULACION}`);
  });

  it.each([
    [{ momento: "cambiada" }, "Clínica Prueba cambió la hora de tu entrevista"],
    [{ momento: "cancelada" }, "Clínica Prueba canceló tu entrevista"],
  ])("%j", (cambios, asunto) => {
    expect(armar(cambios).asunto).toBe(asunto);
  });

  it("en pausa pide no ir, sin motivo, sin lugar y sin archivo", () => {
    const c = armar({ momento: "en_pausa" });
    expect(c.asunto).toBe("Tu entrevista con Clínica Prueba está en pausa. No vayas por ahora");
    expect(c.texto).toContain("aunque la empresa te lo pida");
    expect(c.texto).not.toContain("Calle Uno");
    expect(c.adjuntos).toBeUndefined();
  });

  it("al reactivarse repite cuándo y dónde, con su archivo", () => {
    const c = armar({ momento: "reactivada" });
    expect(c.asunto).toBe("Tu entrevista con Clínica Prueba sigue en pie");
    expect(c.texto).toContain("Calle Uno 1");
    expect(c.corrido).toContain("STATUS:CONFIRMED");
  });

  it("el recordatorio no pide confirmar a quien ya confirmó", () => {
    const c = armar({ momento: "recordatorio", confirmada: true });
    expect(c.asunto).toMatch(/^Tu entrevista con Clínica Prueba: martes/);
    expect(c.texto).not.toContain("para confirmar");
  });

  it("a la empresa le dice si ya confirmó y la lleva a la postulación", () => {
    const c = armar({ para: "empresa", momento: "recordatorio" });
    expect(c.texto).toContain("todavía no confirma");
    expect(c.texto).toContain(`${URL_APP}/empresa/vacantes/${VACANTE}/postulantes/${POSTULACION}`);
    expect(c.texto).not.toContain("Nadie debe cobrarte");
    expect(armar({ para: "empresa", momento: "recordatorio", confirmada: true }).texto).toContain(
      "ya confirmó",
    );
  });

  it.each([
    ["confirmo", /^Confirmaron la entrevista para Enfermería: martes/, "ver su contacto"],
    ["pidio_cambio", /^Te piden otro horario/, "proponerle otra hora"],
    ["cancelo", /^Cancelaron la entrevista para Enfermería/, "No la esperes"],
  ])("le dice a la empresa lo que respondió la persona: %s", (momento, asunto, texto) => {
    const c = armar({ para: "empresa", momento });
    expect(c.asunto).toMatch(asunto);
    expect(c.texto).toContain(texto);
    expect(c.texto).toContain(`${URL_APP}/empresa/vacantes/${VACANTE}/postulantes/${POSTULACION}`);
    expect(c.texto).not.toContain("Nadie debe cobrarte");
  });

  it("si confirma le manda el archivo a la empresa; si cancela, el que lo quita", () => {
    expect(armar({ para: "empresa", momento: "confirmo" }).corrido).toContain("STATUS:CONFIRMED");
    const cancelo = armar({ para: "empresa", momento: "cancelo" }).corrido;
    expect(cancelo).toContain("STATUS:CANCELLED");
    expect(cancelo).toContain("SEQUENCE:1\r\n");
    expect(armar({ para: "empresa", momento: "pidio_cambio" }).adjuntos).toBeUndefined();
  });

  it("si la persona borró su cuenta, lleva a la vacante y no a su postulación", () => {
    const c = armar({ para: "empresa", momento: "sin_cuenta" });
    expect(c.asunto).toBe("Se canceló la entrevista para Enfermería");
    expect(c.texto).toContain("No la esperes");
    expect(c.html).toContain(`${URL_APP}/empresa/vacantes/${VACANTE}"`);
    expect(`${c.html}${c.corrido}`).not.toContain(POSTULACION);
    expect(c.corrido).toContain("STATUS:CANCELLED");
  });

  it("también se arma para la lista de la app", () => {
    expect(resumirAviso("entrevista", datos)).toEqual({
      titulo: "Clínica Prueba te invita a una entrevista",
      nota: "Trae tu INE",
      ruta: `/candidato/postulaciones/${POSTULACION}`,
    });
  });
});

describe("archivo de calendario", () => {
  it("trae la hora, el lugar y el mismo identificador siempre", () => {
    const { adjuntos, corrido } = armar();
    expect(adjuntos).toHaveLength(1);
    expect(adjuntos?.[0]).toMatchObject({ nombre: "entrevista.ics" });
    for (const renglon of [
      `UID:${ENTREVISTA}@inarimex.com`,
      "SEQUENCE:0",
      "DTSTAMP:20261227T180000Z",
      "DTSTART:20270105T160000Z",
      "DTEND:20270105T164500Z",
      "STATUS:CONFIRMED",
      "SUMMARY:Entrevista con Clínica Prueba",
      "LOCATION:Calle Uno 1\\, Toluca\\, CP 50000",
    ]) {
      expect(corrido.split("\r\n")).toContain(renglon);
    }
  });

  it("un cambio y una cancelación reemplazan al evento anterior", () => {
    expect(armar({ momento: "cambiada", cambios: 1 }).corrido).toContain("SEQUENCE:1\r\n");
    const cancelada = armar({ momento: "cancelada", cambios: 1 }).corrido;
    expect(cancelada).toContain("SEQUENCE:2\r\n");
    expect(cancelada).toContain("STATUS:CANCELLED");
    expect(cancelada).toContain(`UID:${ENTREVISTA}@inarimex.com`);
  });

  it("la videollamada lleva su enlace como lugar", () => {
    const enlace = "https://meet.google.com/abc-defg-hij";
    const c = armar({ modalidad: "videollamada", domicilio: null, enlace });
    expect(c.corrido).toContain(`LOCATION:${enlace}`);
    expect(c.texto).toContain(enlace);
  });

  it("lo que escribe una persona no puede agregar campos", () => {
    const { calendario } = armar({ indicaciones: "Hola\r\nEND:VEVENT\nATTACH:https://malo.test" });
    expect(calendario.match(/^(END:VEVENT|ATTACH)/gm)).toEqual(["END:VEVENT"]);
  });

  it("ningún renglón pasa de 75 bytes ni parte una letra", () => {
    const titulo = "ñandú 🦊 ".repeat(30);
    const salida = enCalendario({
      id: "x",
      version: 0,
      cancelado: false,
      emitido: new Date(0),
      inicio: new Date(0),
      minutos: 10,
      titulo,
      lugar: null,
      notas: [],
      enlace: URL_APP,
    });
    const medir = new TextEncoder();
    for (const r of salida.split("\r\n")) expect(medir.encode(r).length).toBeLessThanOrEqual(75);
    expect(salida.replaceAll("\r\n ", "")).toContain(titulo);
  });
});
