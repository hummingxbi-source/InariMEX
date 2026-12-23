import { describe, expect, it } from "vitest";
import { EntradaInvalida, NoEncontrado } from "../../../nucleo";
import { SinEmpresa } from "../tipos";
import {
  AJENA,
  LAURA,
  MARIO,
  repoEmpresaFalso,
  repoVacantesFalso,
  vacanteDe,
} from "./apoyo-pruebas";
import {
  crearServicioVacantes,
  diasRestantes,
  estadoVisible,
  pasosCompletos,
  semaforo,
} from "./vacantes";

const NUEVA = "44444444-0000-4000-8000-000000000001";
const AHORA = new Date("2026-12-11T12:00:00Z");

function servicio(vacantes = [vacanteDe()], estadoTrasPublicar = "publicada", pista?: string) {
  const repoV = repoVacantesFalso(vacantes, estadoTrasPublicar, pista);
  const { repo: empresas } = repoEmpresaFalso();
  const s = crearServicioVacantes({
    repo: repoV.repo,
    empresas,
    nuevoId: () => NUEVA,
    ahora: () => AHORA,
  });
  return { s, ...repoV };
}

const PUESTO = {
  titulo: "Camillero",
  sector: "salud" as const,
  area: null,
  plazas: 1,
  descripcion: "Traslado de pacientes entre áreas de la clínica con cuidado.",
};

describe("crear vacante", () => {
  it("crea el borrador en la empresa de la sesión y devuelve su id", async () => {
    const { s, llamadas, vacantes } = servicio([]);
    expect(await s.crear(LAURA, PUESTO)).toBe(NUEVA);
    expect(llamadas).toEqual([`crear:${vacanteDe().empresaId}`]);
    expect(vacantes.get(NUEVA)?.estado).toBe("borrador");
  });

  it("una cuenta sin empresa no crea vacantes: va al primer ingreso", async () => {
    const { s } = servicio([]);
    await expect(s.crear(MARIO, PUESTO)).rejects.toBeInstanceOf(SinEmpresa);
  });
});

describe("editar una vacante", () => {
  it("no encuentra la vacante de otra empresa aunque se conozca su id", async () => {
    const { s, llamadas } = servicio([vacanteDe({ empresaId: AJENA })]);
    await expect(s.guardarPuesto(LAURA, vacanteDe().id, PUESTO)).rejects.toBeInstanceOf(
      NoEncontrado,
    );
    expect(llamadas).toEqual([]);
  });

  it("no encuentra una vacante que no existe", async () => {
    const { s } = servicio([]);
    await expect(s.obtener(LAURA, NUEVA)).rejects.toBeInstanceOf(NoEncontrado);
  });

  it("guarda los cambios de su propia vacante", async () => {
    const { s, vacantes } = servicio();
    await s.guardarPuesto(LAURA, vacanteDe().id, { ...PUESTO, titulo: "Enfermera de piso" });
    expect(vacantes.get(vacanteDe().id)?.titulo).toBe("Enfermera de piso");
  });

  it("no edita una vacante cerrada", async () => {
    const { s } = servicio([vacanteDe({ estado: "cerrada" })]);
    await expect(s.guardarPuesto(LAURA, vacanteDe().id, PUESTO)).rejects.toBeInstanceOf(
      EntradaInvalida,
    );
  });
});

describe("publicar y cambiar de estado (RF-22)", () => {
  it("publica un borrador completo", async () => {
    const { s } = servicio();
    expect(await s.cambiarEstado(LAURA, vacanteDe().id, "publicar")).toBe("publicada");
  });

  it("devuelve en_revision cuando la base la manda a revisión (más de 50 plazas)", async () => {
    const { s } = servicio([vacanteDe()], "en_revision");
    expect(await s.cambiarEstado(LAURA, vacanteDe().id, "publicar")).toBe("en_revision");
  });

  it.each([
    ["empresa_sin_verificar", /verificamos tu empresa/],
    ["sin_plan", /plan activo/],
    ["sueldo_debajo_del_minimo", /salario mínimo/],
    ["otra_cosa", /Revisa sus datos/],
  ])("explica por qué la base no la publica: %s", async (pista, mensaje) => {
    const { s } = servicio([vacanteDe()], "publicada", pista);
    const error = await s.cambiarEstado(LAURA, vacanteDe().id, "publicar").catch((e) => e);
    expect(error).toBeInstanceOf(EntradaInvalida);
    expect(error.campos.formulario).toMatch(mensaje);
  });

  it("no publica si faltan las condiciones y dice qué falta", async () => {
    const { s, llamadas } = servicio([vacanteDe({ sueldoMin: null, turno: null })]);
    const error = await s.cambiarEstado(LAURA, vacanteDe().id, "publicar").catch((e) => e);
    expect(error).toBeInstanceOf(EntradaInvalida);
    expect(error.campos.formulario).toBe("Antes de publicar, completa: las condiciones.");
    expect(llamadas).toEqual([]);
  });

  it("no publica algo que ya está publicado ni pausa un borrador", async () => {
    const { s } = servicio([vacanteDe({ estado: "publicada" })]);
    await expect(s.cambiarEstado(LAURA, vacanteDe().id, "publicar")).rejects.toBeInstanceOf(
      EntradaInvalida,
    );
    const borrador = servicio();
    await expect(borrador.s.cambiarEstado(LAURA, vacanteDe().id, "pausar")).rejects.toBeInstanceOf(
      EntradaInvalida,
    );
  });

  it("no reactiva una vacante pausada que ya venció", async () => {
    const { s } = servicio([vacanteDe({ estado: "pausada", venceEn: "2026-12-01T00:00:00Z" })]);
    await expect(s.cambiarEstado(LAURA, vacanteDe().id, "reactivar")).rejects.toBeInstanceOf(
      EntradaInvalida,
    );
  });

  it("no cambia el estado de una vacante ajena", async () => {
    const { s } = servicio([vacanteDe({ empresaId: AJENA, estado: "publicada" })]);
    await expect(s.cambiarEstado(LAURA, vacanteDe().id, "cerrar")).rejects.toBeInstanceOf(
      NoEncontrado,
    );
  });
});

describe("borrar un borrador (D-101)", () => {
  it("borra su propio borrador", async () => {
    const { s, vacantes, llamadas } = servicio([vacanteDe({ estado: "borrador" })]);
    await s.borrarBorrador(LAURA, vacanteDe().id);
    expect(vacantes.has(vacanteDe().id)).toBe(false);
    expect(llamadas).toEqual([`borrar:${vacanteDe().id}`]);
  });

  it("no borra una vacante publicada: esa se cierra", async () => {
    const { s, llamadas } = servicio([vacanteDe({ estado: "publicada" })]);
    await expect(s.borrarBorrador(LAURA, vacanteDe().id)).rejects.toBeInstanceOf(EntradaInvalida);
    expect(llamadas).toEqual([]);
  });

  it("no borra el borrador de otra empresa", async () => {
    const { s } = servicio([vacanteDe({ empresaId: AJENA, estado: "borrador" })]);
    await expect(s.borrarBorrador(LAURA, vacanteDe().id)).rejects.toBeInstanceOf(NoEncontrado);
  });
});

describe("listar las vacantes de la empresa", () => {
  it("solo trae las de su empresa y limita a 100", async () => {
    const { s, llamadas } = servicio([vacanteDe(), vacanteDe({ id: NUEVA, empresaId: AJENA })]);
    const lista = await s.listarMias(LAURA, 5000);
    expect(lista.map((v) => v.id)).toEqual([vacanteDe().id]);
    expect(llamadas).toEqual(["listar:100"]);
  });
});

describe("preguntas de descarte (RF-102)", () => {
  const PREGS = [{ texto: "¿Tienes licencia tipo B vigente?", respuestaEsperada: true }];

  it("guarda y vuelve a leer las preguntas", async () => {
    const { s, llamadas } = servicio();
    await s.guardarPreguntas(LAURA, vacanteDe().id, PREGS);
    expect(await s.preguntasDe(LAURA, vacanteDe().id)).toEqual(PREGS);
    expect(llamadas).toContain(`preguntas:${vacanteDe().id}:1`);
  });

  it("no reescribe si las preguntas no cambiaron", async () => {
    const { s, llamadas } = servicio();
    await s.guardarPreguntas(LAURA, vacanteDe().id, PREGS);
    await s.guardarPreguntas(LAURA, vacanteDe().id, [...PREGS]);
    expect(llamadas.filter((l) => l.startsWith("preguntas:")).length).toBe(1);
  });

  it("con postulantes ya no deja cambiarlas", async () => {
    const { s } = servicio([vacanteDe()], "publicada", "ya_hay_postulantes");
    const error = await s.guardarPreguntas(LAURA, vacanteDe().id, PREGS).catch((e) => e);
    expect(error).toBeInstanceOf(EntradaInvalida);
  });
});

describe("renovar y duplicar (RF-21, RF-22)", () => {
  it("renueva una vacante publicada", async () => {
    const { s, llamadas } = servicio([vacanteDe({ estado: "publicada" })]);
    const fecha = await s.renovar(LAURA, vacanteDe().id);
    expect(new Date(fecha).getTime()).toBeGreaterThan(Date.now());
    expect(llamadas).toContain(`renovar:${vacanteDe().id}`);
  });

  it("renueva una vacante ya vencida (D-107)", async () => {
    const { s, llamadas } = servicio([vacanteDe({ estado: "vencida" })]);
    await s.renovar(LAURA, vacanteDe().id);
    expect(llamadas).toContain(`renovar:${vacanteDe().id}`);
  });

  it("no renueva un borrador", async () => {
    const { s } = servicio([vacanteDe({ estado: "borrador" })]);
    await expect(s.renovar(LAURA, vacanteDe().id)).rejects.toBeInstanceOf(EntradaInvalida);
  });

  it("duplica como borrador nuevo copiando los campos", async () => {
    const { s, vacantes } = servicio([vacanteDe({ estado: "publicada", titulo: "Enfermera X" })]);
    const nuevo = await s.duplicar(LAURA, vacanteDe().id);
    expect(nuevo).toBe(NUEVA);
    expect(vacantes.get(NUEVA)?.titulo).toBe("Enfermera X");
    expect(vacantes.get(NUEVA)?.estado).toBe("borrador");
  });
});

describe("ayudantes", () => {
  it("pasosCompletos pide descripción de 30 caracteres y las condiciones obligatorias", () => {
    expect(pasosCompletos(vacanteDe())).toEqual({
      puesto: true,
      condiciones: true,
      requisitos: true,
    });
    expect(pasosCompletos(vacanteDe({ descripcion: "Corta", contrato: null }))).toEqual({
      puesto: false,
      condiciones: false,
      requisitos: true,
    });
  });

  it("diasRestantes redondea hacia arriba y no baja de 0", () => {
    expect(diasRestantes({ venceEn: "2026-12-14T11:00:00Z" }, AHORA)).toBe(3);
    expect(diasRestantes({ venceEn: "2026-12-10T00:00:00Z" }, AHORA)).toBe(0);
    expect(diasRestantes({ venceEn: null }, AHORA)).toBeNull();
  });
});

describe("semáforo de vigencia (RF-21)", () => {
  const en = (dias: number) => new Date(AHORA.getTime() + dias * 86_400_000).toISOString();

  it("más de 5 días es vigente; de 1 a 5, por vencer; 0, vencida", () => {
    expect(semaforo({ estado: "publicada", venceEn: en(6) }, AHORA)).toBe("vigente");
    expect(semaforo({ estado: "publicada", venceEn: en(5) }, AHORA)).toBe("por_vencer");
    expect(semaforo({ estado: "pausada", venceEn: en(1) }, AHORA)).toBe("por_vencer");
    expect(semaforo({ estado: "publicada", venceEn: en(-1) }, AHORA)).toBe("vencida");
  });

  it("borradores, revisión y cerradas no tienen semáforo", () => {
    for (const estado of ["borrador", "en_revision", "cerrada"] as const) {
      expect(semaforo({ estado, venceEn: en(3) }, AHORA)).toBeNull();
    }
  });

  it("una publicada con el plazo vencido se ve como vencida aunque la tarea diaria no haya corrido", () => {
    expect(estadoVisible({ estado: "publicada", venceEn: en(-2) }, AHORA)).toBe("vencida");
    expect(estadoVisible({ estado: "publicada", venceEn: en(2) }, AHORA)).toBe("publicada");
  });
});
