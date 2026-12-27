import { randomUUID } from "node:crypto";
import type { APIRequestContext } from "@playwright/test";
import { borrarEmpresa, comoPersona } from "../apoyo/base";
import { entrarAlPanel, preparar } from "../apoyo/escenario";
import { entrar, expect, test } from "../apoyo/prueba";

// Parte C: avisos de entrevista con su archivo de calendario (NT-05, NT-06, D-142) y pausa por seguridad (D-143). Los correos
// llegan a la bandeja de prueba local; nada sale a internet.

const BANDEJA = "http://127.0.0.1:55324/api/v1";

/** Lo mismo que hace Cloudflare cada minuto. */
const correrTareaDeCorreos = async (request: APIRequestContext) => {
  const r = await request.get("/cdn-cgi/handler/scheduled?cron=*+*+*+*+*");
  expect(r.status()).toBe(200);
};

/** Espera un correo por su asunto y devuelve su texto y su archivo de calendario. */
async function correoDe(request: APIRequestContext, para: string, asunto: RegExp, adjuntos = 1) {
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
  expect(correo.Attachments).toHaveLength(adjuntos);
  if (adjuntos === 0) return { texto: correo.Text, calendario: "" };
  const [adjunto] = correo.Attachments;
  expect(adjunto).toMatchObject({ FileName: "entrevista.ics", ContentType: "text/calendar" });
  const archivo = await request.get(`${BANDEJA}/message/${id}/part/${adjunto?.PartID}`);
  return { texto: correo.Text, calendario: (await archivo.text()).replaceAll("\r\n ", "") };
}

test("la entrevista avisa al agendarla y un día antes, con su archivo de calendario", async ({
  page,
  browser,
  request,
  cuentas,
}) => {
  test.setTimeout(90_000);
  const [deAna, deLaura] = [await cuentas.crear("candidato"), await cuentas.crear("empresa")];
  const [ana, laura] = [await comoPersona(deAna), await comoPersona(deLaura)];
  const empresa = randomUUID();
  try {
    const { postulacion } = await preparar(empresa, ana, laura);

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
    const confirmo = await correoDe(request, deLaura.correo, /^Confirmaron la entrevista/);
    expect(confirmo.texto).toContain("ver su contacto");
    expect(confirmo.calendario).toContain(`UID:${entrevista}@inarimex.com\r\n`);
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

    // Si pide otra hora o cancela, la empresa se entera (NT-42, D-147).
    await ana.llamar("responder_entrevista", { p_id: entrevista, p_respuesta: "cambio_pedido" });
    await correoDe(request, deLaura.correo, /^Te piden otro horario/, 0);
    await ana.llamar("responder_entrevista", { p_id: entrevista, p_respuesta: "cancelada" });
    const cancelo = await correoDe(request, deLaura.correo, /^Cancelaron la entrevista/);
    expect(cancelo.calendario).toContain("STATUS:CANCELLED");
    const contexto = await browser.newContext();
    const deEmpresa = await contexto.newPage();
    await entrar(deEmpresa, deLaura, "/avisos");
    await deEmpresa.getByRole("link", { name: /Cancelaron la entrevista/ }).click();
    await expect(deEmpresa).toHaveURL(new RegExp(`/postulantes/${postulacion}`));
    await expect(deEmpresa.getByRole("heading", { level: 1 })).toBeVisible();
    await contexto.close();
  } finally {
    await borrarEmpresa(empresa);
  }
});

test("si la empresa se pausa, avisa de no acudir, y al reactivarla avisa que sigue en pie", async ({
  page,
  request,
  cuentas,
}) => {
  const [deAna, deLaura] = [await cuentas.crear("candidato"), await cuentas.crear("empresa")];
  const [ana, laura] = [await comoPersona(deAna), await comoPersona(deLaura)];
  const empresa = randomUUID();
  try {
    const { postulacion } = await preparar(empresa, ana, laura);
    const entrevista = await laura.llamar("agendar_entrevista", {
      p_postulacion_id: postulacion,
      p_modalidad: "llamada",
      p_inicia_en: new Date(Date.now() + 72 * 3_600_000).toISOString(),
    });

    await entrarAlPanel(page, await cuentas.crear("admin"));
    await page.goto(`/admin/empresas/${empresa}`);
    const motivo = "Motivo de prueba";
    await page.getByText("Pausar o suspender").click();
    await page.getByText("Pausar", { exact: true }).click();
    await page.getByLabel("Motivo").fill(motivo);
    await page.getByRole("button", { name: "Guardar cambio" }).click();
    await expect(page.getByText("Cuenta: pausada")).toBeVisible();
    const pausa = await correoDe(request, deAna.correo, /está en pausa. No vayas/, 0);
    expect(pausa.texto).toContain("aunque la empresa te lo pida");
    expect(pausa.texto).not.toContain(motivo);

    await page.getByText("Reactivar", { exact: true }).click();
    await page.getByRole("button", { name: "Guardar cambio" }).click();
    await expect(page.getByText("Pausar o suspender")).toBeVisible();
    const sigue = await correoDe(request, deAna.correo, /sigue en pie/);
    expect(sigue.calendario).toContain(`UID:${entrevista}@inarimex.com\r\n`);
  } finally {
    await borrarEmpresa(empresa);
  }
});

test("si la persona borra su cuenta, la empresa sabe que no va a llegar", async ({
  page,
  browser,
  request,
  cuentas,
}) => {
  test.setTimeout(90_000);
  const [deAna, deLaura] = [await cuentas.crear("candidato"), await cuentas.crear("empresa")];
  const [ana, laura] = [await comoPersona(deAna), await comoPersona(deLaura)];
  const empresa = randomUUID();
  try {
    const { postulacion, vacante } = await preparar(empresa, ana, laura);
    await laura.llamar("agendar_entrevista", {
      p_postulacion_id: postulacion,
      p_modalidad: "llamada",
      p_inicia_en: new Date(Date.now() + 72 * 3_600_000).toISOString(),
    });

    await entrar(page, deAna, "/cuenta/borrar");
    await page.getByLabel("Tu contraseña").fill(deAna.contrasena);
    await page.getByText("Entiendo que mis datos no se pueden recuperar").click();
    await page.getByRole("button", { name: "Borrar mi cuenta" }).click();
    await expect(page).not.toHaveURL(/\/cuenta\/borrar/);

    const aviso = await correoDe(request, deLaura.correo, /^Se canceló la entrevista/);
    expect(aviso.texto).toContain("No la esperes");
    expect(aviso.calendario).toContain("STATUS:CANCELLED");
    const contexto = await browser.newContext();
    const deEmpresa = await contexto.newPage();
    await entrar(deEmpresa, deLaura, "/avisos");
    await deEmpresa.getByRole("link", { name: /Se canceló la entrevista/ }).click();
    await expect(deEmpresa).toHaveURL(new RegExp(`/empresa/vacantes/${vacante}$`));
    await expect(deEmpresa.getByRole("heading", { level: 1 })).toBeVisible();
    await contexto.close();
  } finally {
    await borrarEmpresa(empresa);
  }
});
