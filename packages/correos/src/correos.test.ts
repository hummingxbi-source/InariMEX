import { describe, expect, it } from "vitest";
import { armarCorreo, resumirAviso } from "./index";

const URL_APP = "https://app.prueba.test";
const verificacion = {
  empresa: "Clínica Prueba",
  que: "empresa",
  sucursal: null,
  resultado: "correccion_pedida",
  motivo: "Falta el número exterior",
};

function armar(tipo: string, datos: unknown) {
  const correo = armarCorreo(tipo, datos, URL_APP);
  if (!correo) throw new Error("No se armó el correo");
  return correo;
}

describe("armarCorreo", () => {
  it("dice lo mismo en HTML y en texto, con un solo botón", () => {
    const c = armar("verificacion_resuelta", verificacion);
    for (const cuerpo of [c.html, c.texto]) {
      expect(cuerpo).toContain("Falta el número exterior");
      expect(cuerpo).toContain(`${URL_APP}/empresa/verificacion`);
    }
    expect(c.html.match(/<a /g)).toHaveLength(1);
  });

  it.each([
    ["empresa", "aprobada", null, "Aprobamos Clínica Prueba"],
    ["sucursal", "aprobada", "Neza", "Aprobamos la sucursal Neza"],
    ["rfc", "rechazada", null, "No pudimos aprobar tu nuevo RFC"],
  ])("explica el resultado de %s %s", (que, resultado, sucursal, asunto) => {
    expect(
      armar("verificacion_resuelta", { ...verificacion, que, resultado, sucursal }).asunto,
    ).toBe(asunto);
  });

  it("invita con rol y sucursal", () => {
    const c = armar("invitacion_equipo", {
      empresa: "Clínica",
      sucursal: "Neza",
      rol: "encargado",
    });
    expect(c.texto).toContain("encargado de sucursal en Neza");
    expect(c.texto).toContain(`${URL_APP}/registro`);
  });

  it.each([
    [["Neza"], "en Neza."],
    [["Metepec", "Neza"], "en Metepec y Neza."],
    [["Metepec", "Neza", "Toluca"], "en Metepec, Neza y Toluca."],
    [null, "con el rol de reclutador en Neza."],
  ])("la invitación nombra todas sus sucursales: %j", (sucursales, texto) => {
    const datos = { empresa: "Clínica", sucursal: "Neza", sucursales, rol: "reclutador" };
    expect(armar("invitacion_equipo", datos).texto).toContain(texto);
  });

  it.each([
    ["empresa", "pausada", null, "Pausamos la cuenta de Clínica"],
    ["empresa", "suspendida", null, "Suspendimos la cuenta de Clínica"],
    ["sucursal", "pausada", "Neza", "Pausamos la sucursal Neza"],
    ["vacante", "normal", "Enfermera", "Reactivamos la vacante Enfermera"],
  ])("avisa de %s %s", (que, estado, nombre, asunto) => {
    const c = armar("seguridad_cambiada", {
      empresa: "Clínica",
      que,
      nombre,
      estado,
      motivo: "Dos reportes",
    });
    expect(c.asunto).toBe(asunto);
    expect(c.texto).toContain("Motivo: Dos reportes");
  });

  it.each([
    [["empresa"], "Clínica 1 espera tu revisión"],
    [["empresa", "rfc"], "2 revisiones nuevas te esperan"],
    [["vacante", "cambio"], "2 revisiones nuevas te esperan"],
    [["lista_69b", "empresa"], "Clínica 1 apareció en la lista 69-B"],
  ])("le dice al administrador qué hay de nuevo: %j", (tipos, asunto) => {
    const nuevas = tipos.map((tipo, i) => ({ tipo, empresa: `Clínica ${i + 1}` }));
    const c = armar("pendientes_admin", { nuevas, total: 9 });
    expect(c.asunto).toBe(asunto);
    expect(c.texto).toContain("son 9 pendientes");
    expect(c.texto).toContain(`${URL_APP}/admin`);
  });

  it.each([
    ["vacante", true, "Tu vacante Neza ya está publicada", "/empresa/vacantes/"],
    ["vacante", false, "Corrige tu vacante Neza para publicarla", "/empresa/vacantes/"],
    ["cambio_vacante", true, "Aprobamos tus cambios en Neza", "/empresa/vacantes/"],
    ["cambio_sucursal", false, "No aprobamos tus cambios en la sucursal Neza", "/empresa\n"],
  ])("cuenta cómo salió la revisión: %s %s", (que, aprobada, asunto, ruta) => {
    const c = armar("revision_resuelta", {
      que,
      id: "e2000000-0000-4000-8000-000000000002",
      nombre: "Neza",
      aprobada,
      motivo: aprobada ? null : "Aclara el horario",
    });
    expect(c.asunto).toBe(asunto);
    expect(c.texto).toContain(`${URL_APP}${ruta}`);
    expect(c.texto.includes("Motivo: Aclara el horario")).toBe(!aprobada);
  });

  it("un reporte de peligro manda en el asunto del correo de pendientes", () => {
    const nuevas = [
      { tipo: "reporte_peligro", empresa: "Hospital Jardín" },
      { tipo: "lista_69b", empresa: "Fonda Sol" },
    ];
    const c = armar("pendientes_admin", { nuevas, total: 2 });
    expect(c.asunto).toBe("Reporte de peligro sobre Hospital Jardín");
    expect(c.texto).not.toContain("1 día hábil");
  });

  it.each([
    [1, "Hospital Jardín lleva más de 1 día hábil esperando"],
    [3, "3 pendientes llevan más de 1 día hábil esperando"],
  ])("le recuerda al administrador lo atrasado: %i", (total, asunto) => {
    const nuevas = [{ tipo: "empresa", empresa: "Hospital Jardín" }];
    const c = armar("pendientes_admin", { nuevas, total, atrasadas: true });
    expect(c.asunto).toBe(asunto);
    expect(c.texto).toContain("Hospital Jardín: empresa por verificar");
    expect(c.texto).not.toContain("prometimos");
  });

  it("avisa al administrador que una empresa contestó un reporte", () => {
    const nuevas = [{ tipo: "respuesta_reporte", empresa: "Hospital Jardín" }];
    const c = armar("pendientes_admin", { nuevas, total: 1 });
    expect(c.asunto).toBe("Hospital Jardín espera tu revisión");
    expect(c.texto).toContain("Hospital Jardín: contestó un reporte");
    expect(c.texto).not.toContain("1 día hábil");
  });

  it.each([
    [1, "Algo está fallando en InariMex: tarea limpieza"],
    [4, "4 cosas están fallando en InariMex"],
  ])("avisa al administrador que el servidor falla: %i", (total, asunto) => {
    const fallas = [{ donde: "tarea limpieza", texto: "tarea_fallo <b>", cuantos: 1 }];
    const c = armar("falla_servidor", { fallas, total });
    expect(c.asunto).toBe(asunto);
    expect(c.texto).toContain("- tarea limpieza: tarea_fallo <b> (1 vez)");
    expect(c.html).not.toContain("<b>");
    expect(c.texto).toContain(`${URL_APP}/admin/salud`);
  });

  it("avisa al administrador que una tarea se detuvo", () => {
    const c = armar("falla_servidor", { detenidas: ["limpieza"] });
    expect(c.asunto).toBe("Una tarea automática se detuvo en InariMex");
    expect(c.texto).toContain("- Borrar los datos vencidos");
    const dos = armar("falla_servidor", { detenidas: ["correos", "vacantes"] });
    expect(dos.asunto).toBe("2 tareas automáticas se detuvieron en InariMex");
  });

  it("avisa al administrador de muchos intentos de entrar", () => {
    const de = (tipo: string) => armar("falla_servidor", { intentos: [{ tipo, cuantos: 120 }] });
    const c = de("contrasena");
    expect(c.asunto).toBe("Muchos intentos de entrar a InariMex");
    expect(c.texto).toContain("- Contraseña equivocada: 120 en una hora");
    expect(c.texto).not.toContain("cámbienla");
    expect(de("segundo_factor").texto).toContain("cámbienla");
  });

  it.each([
    ["en_busqueda", "Ya estamos buscando: Chef", "Ver mi solicitud"],
    ["otra_vez", "Seguimos buscando: Chef", "Ver mi solicitud"],
    ["terna_lista", "Ya tenemos a quién presentarte: Chef", "Ver mi terna"],
    ["cerrada", "Cerramos tu búsqueda: Chef", "Ver mi solicitud"],
    ["cancelada", "No pudimos tomar tu búsqueda: Chef", "Ver mi solicitud"],
  ])("le cuenta a la empresa cómo va su headhunting: %s", (momento, asunto, boton) => {
    const c = armar("headhunting", { puesto: "Chef", momento, mensaje: "Llámanos" });
    expect(c.asunto).toBe(asunto);
    expect(c.texto).toContain(boton);
    expect(c.texto).toContain("Mensaje de InariMex: Llámanos");
    expect(c.texto).toContain(`${URL_APP}/empresa/headhunting`);
  });

  it("le cuenta a la empresa cómo quedó un reporte", () => {
    const c = armar("reporte_resuelto", { vacante: "Enfermera", mensaje: "Cuiden el trato" });
    expect(c.asunto).toBe("Revisamos un reporte sobre Enfermera");
    expect(c.texto).toContain("Mensaje de InariMex: Cuiden el trato");
  });

  it.each([
    ["suspendido", "Suspendimos tu cuenta de InariMex"],
    ["activo", "Tu cuenta de InariMex está activa otra vez"],
    ["borrada", "Borramos tu cuenta de InariMex"],
  ])("avisa que su cuenta cambió: %s", (que, asunto) => {
    const c = armar("cuenta_cambiada", { que, motivo: "Datos falsos" });
    expect(c.asunto).toBe(asunto);
    expect(c.texto).toContain("Motivo: Datos falsos");
  });

  it("avisa que cambió la contraseña y qué hacer si no fue la persona", () => {
    const c = armar("acceso_cambiado", { que: "contrasena" });
    expect(c.asunto).toBe("Cambió la contraseña de tu cuenta de InariMex");
    expect(c.html).toContain("/recuperar");
  });

  it("avisa al correo anterior que la cuenta ya usa otro", () => {
    const c = armar("acceso_cambiado", { que: "correo" });
    expect(c.asunto).toBe("Tu cuenta de InariMex ya usa otro correo");
    expect(c.html).not.toContain("/recuperar");
  });

  it("distingue la solicitud de su recordatorio", () => {
    const datos = { empresa: "Clínica", persona: "Ana Prueba", recordatorio: false };
    expect(armar("acceso_solicitado", datos).asunto).toBe("Ana Prueba pide entrar a Clínica");
    expect(armar("acceso_solicitado", { ...datos, recordatorio: true }).asunto).toContain(
      "sigue esperando",
    );
  });

  it("no deja meter HTML ni encabezados con un nombre", () => {
    const c = armar("acceso_solicitado", {
      empresa: "Clínica",
      persona: 'Ana\r\nBcc: x@prueba.test <a href="https://malo.test">',
      recordatorio: false,
    });
    expect(c.asunto).not.toMatch(/[\r\n]/);
    expect(c.html).not.toContain('href="https://malo.test"');
    expect(c.html.match(/<a /g)).toHaveLength(1);
  });

  const vacante = { id: "e2000000-0000-4000-8000-000000000002", titulo: "Auxiliar" };
  const postulacion = { ...vacante, empresa: "Clínica" };

  it("con una vacante lleva directo a ella; con varias, a la lista", () => {
    const una = armar("vacantes_por_vencer", { vacantes: [{ ...vacante, dias: 0 }] });
    expect(una.asunto).toBe("Tu vacante Auxiliar vence hoy");
    expect(una.texto).toContain(`${URL_APP}/empresa/vacantes/${vacante.id}`);
    const varias = armar("vacantes_por_vencer", {
      vacantes: Array.from({ length: 12 }, () => ({ ...vacante, dias: 5 })),
    });
    expect(varias.asunto).toBe("12 vacantes están por vencer");
    expect(varias.texto).toContain("Y 2 más");
    expect(varias.texto).toMatch(/\/empresa\n/);
  });

  it("distingue recordar de pausar", () => {
    const recordar = { ...vacante, sin_abrir: 1, pausada: false };
    expect(armar("vacantes_sin_atender", { vacantes: [recordar] }).texto).toContain(
      "Auxiliar: 1 postulación sin abrir\n",
    );
    const mixto = armar("vacantes_sin_atender", {
      vacantes: [recordar, { ...recordar, sin_abrir: 3, pausada: true }],
    });
    expect(mixto.asunto).toBe("Pausamos una vacante sin atender");
    expect(mixto.html).toContain("3 postulaciones sin abrir (pausada)");
  });

  it("confirma la postulación con el resumen de la vacante", () => {
    const c = armar("postulacion_enviada", { ...postulacion, municipio: "Metepec" });
    expect(c.texto).toContain("- Dónde: Metepec");
    expect(c.texto).toContain(`${URL_APP}/candidato/postulaciones/${vacante.id}`);
    expect(c.html).not.toContain("Dejar de recibir");
  });

  it.each([
    ["vista", "ya vio tu postulación"],
    ["entrevista", "quiere entrevistarte"],
    ["descartado", "Novedades de tu postulación"],
  ])("avisa el cambio a %s y deja darse de baja", (estado, asunto) => {
    const baja = `${URL_APP}/avisos/baja/x`;
    const c = armarCorreo("postulacion_movida", { ...postulacion, estado }, URL_APP, baja);
    expect(c?.asunto).toContain(asunto);
    expect(c?.html).toContain(`href="${baja}"`);
    expect(c?.texto).toContain(baja);
  });

  it("junta a los postulantes nuevos por vacante", () => {
    const una = armar("postulantes_nuevos", { vacantes: [{ ...vacante, nuevos: 1 }] });
    expect(una.asunto).toBe("1 persona nueva en Auxiliar");
    expect(una.texto).toContain(`/empresa/vacantes/${vacante.id}/postulantes`);
    const varias = armar("postulantes_nuevos", {
      vacantes: [
        { ...vacante, nuevos: 1 },
        { ...vacante, titulo: "Cocina", nuevos: 2 },
      ],
    });
    expect(varias.asunto).toBe("3 personas nuevas en tus vacantes");
    expect(varias.texto).toContain("- Cocina: 2 personas nuevas");
  });

  it("no arma un correo incompleto ni de un tipo desconocido", () => {
    expect(armarCorreo("invitacion_equipo", {}, URL_APP)).toBeNull();
    expect(armarCorreo("toString", {}, URL_APP)).toBeNull();
  });
});

it.each([
  [3, 2, "Tu prueba gratis termina en 3 días", "dejan de ver tus 2 vacantes publicadas"],
  [1, 1, "Tu prueba gratis termina mañana", "dejan de ver tu vacante publicada"],
  [0, 0, "Tu prueba gratis termina hoy", "ya no podrás publicar vacantes"],
])("la prueba termina en %i días, con %i vacantes", (dias, vacantes, asunto, texto) => {
  // Todavía es 20 de marzo en México.
  const c = armar("prueba_por_terminar", {
    empresa: "Clínica",
    dias,
    termina: "2027-03-21T00:30:00+00:00",
    vacantes,
  });
  expect(c.asunto).toBe(asunto);
  expect(c.texto).toContain("termina el 20 de marzo");
  expect(c.texto).toContain(texto);
  expect(c.texto).toContain(`${URL_APP}/empresa/plan`);
});

describe("vacantes para ti", () => {
  const una = {
    id: "f2000000-0000-4000-8000-000000000001",
    titulo: "Enfermera general",
    empresa: "Hospital Jardín",
    municipio: "Metepec",
    sueldo_min: 12000,
    sueldo_max: 14000,
  };

  it("con una sola, lleva directo a ella", () => {
    const c = armar("vacantes_para_ti", { total: 1, vacantes: [una] });
    expect(c.asunto).toBe("Vacante nueva para ti: Enfermera general");
    expect(c.texto).toContain(
      "Enfermera general, Hospital Jardín (Metepec): $12,000 a $14,000 al mes",
    );
    expect(c.texto).toContain(`${URL_APP}/candidato/vacantes/${una.id}`);
  });

  it("con varias, cuenta las que no caben", () => {
    const otra = { ...una, municipio: null, sueldo_min: null, sueldo_max: null };
    const c = armar("vacantes_para_ti", { total: 9, vacantes: [una, otra] });
    expect(c.asunto).toBe("9 vacantes nuevas que te pueden quedar");
    expect(c.texto).toContain("Enfermera general, Hospital Jardín: sueldo por definir");
    expect(c.texto).toContain("Y 7 más");
    expect(c.texto).toMatch(/\/candidato\/vacantes(?!\/)/);
  });
});

it("invita a postularse sin prometer el trabajo y con la fecha de México", () => {
  const datos = {
    vacante: "f2000000-0000-4000-8000-000000000001",
    titulo: "Enfermera general",
    empresa: "Hospital Jardín",
    municipio: "Metepec",
    vence_en: "2027-01-11T03:00:00+00:00",
  };
  const c = armar("invitacion_vacante", datos);
  expect(c.asunto).toBe("Hospital Jardín te invita a postularte a Enfermera general");
  expect(c.texto).toContain("en Metepec.");
  expect(c.texto).toContain("Tienes hasta el 10 de enero.");
  expect(c.texto).toContain(`${URL_APP}/candidato/vacantes/${datos.vacante}`);
  expect(armar("invitacion_vacante", { ...datos, municipio: null }).texto).toContain(
    "te invita a postularte a Enfermera general.",
  );
});

it("avisa de un dispositivo nuevo con la hora de México", () => {
  const c = armar("acceso_nuevo", {
    dispositivo: "Chrome en Android",
    cuando: "2026-12-24T03:19:53.549807+00:00",
  });
  expect(c.asunto).toBe("Entraron a tu cuenta desde Chrome en Android");
  expect(c.texto).toMatch(/23 de diciembre de 2026.*9:19/);
  expect(c.texto).toContain(`${URL_APP}/recuperar`);
});

describe("resumirAviso", () => {
  it("dice en la app lo mismo que el asunto del correo", () => {
    expect(resumirAviso("verificacion_resuelta", verificacion)).toEqual({
      titulo: armar("verificacion_resuelta", verificacion).asunto,
      nota: "Falta el número exterior",
      ruta: "/empresa/verificacion",
    });
    expect(resumirAviso("no_existe", {})).toBeNull();
  });
});
