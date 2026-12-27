import { describe, expect, it } from "vitest";
import { type DatosDeFicha, recibePropinas, renglonesDeVacante } from "./ficha";

const vacante = (cambios: Partial<DatosDeFicha> = {}): DatosDeFicha => ({
  sector: "salud",
  area: null,
  plazas: 1,
  jornada: "tiempo_completo",
  horasSemana: null,
  camposSector: null,
  turno: "matutino",
  horario: null,
  contrato: "planta",
  prestaciones: ["de_ley"],
  municipio: "Metepec",
  escolaridadMin: null,
  experienciaMinMeses: 0,
  ...cambios,
});

/** { Turno: "Matutino | Lunes a viernes" } para leer la ficha de un vistazo. */
const ficha = (v: DatosDeFicha, domicilio: string | null = null) =>
  Object.fromEntries(
    renglonesDeVacante(v, domicilio).map((r) => [
      r.etiqueta,
      [r.valor, r.detalle].filter(Boolean).join(" | "),
    ]),
  );

describe("la ficha de una vacante (RF-32, D-135)", () => {
  it("salud: guardias con su horario y cédula", () => {
    const f = ficha(
      vacante({
        area: "Quirófano",
        horasSemana: 42,
        camposSector: {
          guardias: true,
          esquemaGuardia: "12x36",
          horarioGuardia: "de 20:00 a 8:00",
          cedula: "requerida",
        },
      }),
      "Avenida Ficticia 11",
    );
    expect(f).toMatchObject({
      Área: "Quirófano",
      Jornada: "Tiempo completo · 42 horas a la semana",
      Lugar: "Metepec | Avenida Ficticia 11",
      Guardias: "12 x 36 · de 20:00 a 8:00",
      "Cédula profesional": "Requerida",
      Contrato: "De planta | De ley",
    });
  });

  it("restaurantes: propinas, descanso y el turno partido junto al turno", () => {
    const v = vacante({
      sector: "restaurantes",
      turno: "vespertino",
      horario: "Martes a domingo",
      camposSector: {
        propinas: true,
        propinasAprox: 3000,
        turnoPartido: true,
        diaDescanso: "entre_semana",
        transporteCierre: true,
      },
    });
    expect(recibePropinas(v)).toBe(true);
    expect(renglonesDeVacante(v, null).filter((r) => r.etiqueta === "Turno")).toEqual([
      {
        etiqueta: "Turno",
        valor: "Vespertino",
        detalle: "Martes a domingo. Turno partido, con descanso en medio",
      },
    ]);
    expect(ficha(v)).toMatchObject({
      Propinas: "Sí, aprox. $3,000 al mes",
      "Día de descanso": "Entre semana",
      Transporte: "Apoyo al cierre",
    });
  });

  it("escuelas: nivel, materia, duración y cuándo empieza", () => {
    const v = vacante({
      sector: "escuelas",
      camposSector: {
        nivel: "secundaria",
        materia: "Inglés",
        duracion: "semestre",
        inicio: "Febrero de 2027",
      },
    });
    expect(recibePropinas(v)).toBe(false);
    expect(ficha(v)).toMatchObject({
      Nivel: "Secundaria",
      Materia: "Inglés",
      Duración: "Semestre",
      Empieza: "Febrero de 2027",
    });
  });

  it("lo que la empresa no llenó no sale", () => {
    const f = ficha(vacante({ turno: null, contrato: null, municipio: null }));
    expect(Object.keys(f)).toEqual(["Jornada", "Piden"]);
  });

  it("piden: los estudios primero y la experiencia de detalle", () => {
    expect(ficha(vacante({ escolaridadMin: "licenciatura", experienciaMinMeses: 24 })).Piden).toBe(
      "Licenciatura | 2 años",
    );
    expect(ficha(vacante({ experienciaMinMeses: 24 })).Piden).toBe("2 años");
  });

  it("las plazas solo se dicen si hay más de una", () => {
    expect(ficha(vacante({ plazas: 1 })).Plazas).toBeUndefined();
    expect(ficha(vacante({ plazas: 3 })).Plazas).toBe("3");
  });
});
