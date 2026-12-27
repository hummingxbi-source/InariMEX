import { randomUUID } from "node:crypto";
import type { APIRequestContext } from "@playwright/test";
import { borrarEmpresa, comoPersona, guardar } from "../apoyo/base";
import { entrar, expect, test } from "../apoyo/prueba";

// Parte C: avisos de entrevista con su archivo de calendario (NT-05, NT-06, D-142). Los correos
// llegan a la bandeja de prueba local; nada sale a internet.

const BANDEJA = "http://127.0.0.1:55324/api/v1";

/** Lo mismo que hace Cloudflare cada minuto. */
const correrTareaDeCorreos = async (request: APIRequestContext) => {
  const r = await request.get("/cdn-cgi/handler/scheduled?cron=*+*+*+*+*");
  expect(r.status()).toBe(200);
};

/** Espera un correo por su asunto y devuelve su texto y su archivo de calendario. */
async function correoDe(request: APIRequestContext, para: string, asunto: RegExp) {
  let id = "";
  await expect
    .poll(
      async () => {
        await correrTareaDeCorreos(request);
        const r = await request.get(`${BANDEJA}/search`, { params: { query: `to:${para}` } });
        const { messages } = (await r.json()) as { messages: { ID: string; Subject: string }[] };
        id = messages.find((m) => asunto.test(m.Subject))?.ID ?? "";
        return id;
      },
      { timeout: 30_000, intervals: [1000] },
    )
    .not.toBe("");
  const correo = (await (await request.get(`${BANDEJA}/message/${id}`)).json()) as {
    Text: string;
    Attachments: { PartID: string; FileName: string; ContentType: string }[];
  };
  expect(correo.Attachments).toHaveLength(1);
  const [adjunto] = correo.Attachments;
  expect(adjunto).toMatchObject({ FileName: "entrevista.ics", ContentType: "text/calendar" });
  const archivo = await request.get(`${BANDEJA}/message/${id}/part/${adjunto?.PartID}`);
  return { texto: correo.Text, calendario: (await archivo.text()).replaceAll("\r\n ", "") };
}

test("la entrevista avisa al agendarla y un día antes, con su archivo de calendario", async ({
  page,
  request,
  cuentas,
}) => {
  const [deAna, deLaura] = [await cuentas.crear("candidato"), await cuentas.crear("empresa")];
  const [ana, laura] = [await comoPersona(deAna), await comoPersona(deLaura)];
  const empresa = randomUUID();
  const vacante = randomUUID();
  try {
    await guardar("organizaciones", {
      id: empresa,
      nombre_comercial: "E2E Clínica de prueba",
      tipo: "pyme",
      sector: "salud",
      municipio: "Toluca",
      estado_verificacion: "verificada",
    });
    await guardar("miembros", { organizacion_id: empresa, perfil_id: laura.id, rol: "dueno" });
    await guardar("vacantes", {
      id: vacante,
      organizacion_id: empresa,
      titulo: "Enfermería de prueba",
      sector: "salud",
      descripcion: "Vacante de una prueba automática. Se borra sola al terminar.",
      sueldo_min: 12000,
      sueldo_max: 14000,
      turno: "matutino",
      contrato: "planta",
      prestaciones: ["de_ley"],
      municipio: "Toluca",
      estado: "publicada",
    });
    await guardar("candidatos", {
      perfil_id: ana.id,
      municipio: "Toluca",
      sector: "salud",
      sueldo_min: 9000,
      turnos: ["matutino"],
    });
    const postulacion = await ana.llamar("postularme", { p_vacante_id: vacante });
    for (const p_nuevo_estado of ["vista", "en_revision"]) {
      await laura.llamar("cambiar_estado_postulacion", {
        p_postulacion_id: postulacion,
        p_nuevo_estado,
      });
    }

    // Un poco más de 24 horas: el recordatorio toca durante la prueba.
    const enlace = "https://meet.google.com/abc-defg-hij";
    const entrevista = await laura.llamar("agendar_entrevista", {
      p_postulacion_id: postulacion,
      p_modalidad: "videollamada",
      p_inicia_en: new Date(Date.now() + 24 * 3_600_000 + 12_000).toISOString(),
      p_enlace: enlace,
    });
    const invitacion = await correoDe(request, deAna.correo, /te invita a una entrevista/);
    expect(invitacion.texto).toContain("para confirmar o pedir otro horario");
    expect(invitacion.calendario).toContain(`UID:${entrevista}@inarimex.com\r\n`);
    expect(invitacion.calendario).toContain(`LOCATION:${enlace}\r\n`);

    await ana.llamar("responder_entrevista", { p_id: entrevista, p_respuesta: "confirmada" });
    const deElla = await correoDe(request, deAna.correo, /^Tu entrevista con/);
    expect(deElla.texto).not.toContain("para confirmar");
    expect(deElla.calendario).toContain(`UID:${entrevista}@inarimex.com\r\n`);
    const deLaEmpresa = await correoDe(request, deLaura.correo, /^Entrevista para/);
    expect(deLaEmpresa.texto).toContain("ya confirmó");

    // En la app se ven los dos y llevan a la postulación.
    await entrar(page, deAna, "/avisos");
    await expect(page.getByText(/te invita a una entrevista/)).toBeVisible();
    await page.getByRole("link", { name: /Tu entrevista con/ }).click();
    await expect(page).toHaveURL(new RegExp(`/candidato/postulaciones/${postulacion}`));
  } finally {
    await borrarEmpresa(empresa);
  }
});
