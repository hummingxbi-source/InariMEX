import { randomUUID } from "node:crypto";
import { PENDIENTES, problemasDeAccesibilidad } from "../apoyo/accesibilidad";
import {
  borrarEmpresa,
  comoPersona,
  completarCv,
  guardar,
} from "../apoyo/base";
import { preparar } from "../apoyo/escenario";
import { entrar, expect, otraVentana, test } from "../apoyo/prueba";

// Parte A: lo que pide la fase A4 del plan. Se postula, la invitan a entrevista, confirma y se
// escriben con la empresa (RF-33, RF-43, RF-99, RF-115).
test("se postula, confirma su entrevista y se escribe con la empresa", async ({
  page,
  context,
  browser,
  cuentas,
}) => {
  test.setTimeout(120_000);
  const [deAna, deBety, deLaura] = [
    await cuentas.crear("candidato"),
    await cuentas.crear("candidato"),
    await cuentas.crear("empresa"),
  ];
  const [ana, bety, laura] = [
    await comoPersona(deAna),
    await comoPersona(deBety),
    await comoPersona(deLaura),
  ];
  const empresa = randomUUID();
  try {
    const { vacante } = await preparar(empresa, ana, laura);
    await guardar("candidatos", {
      perfil_id: bety.id,
      municipio: "Toluca",
      sector: "salud",
      turnos: ["matutino"],
    });
    await completarCv(bety.id);

    await entrar(page, deBety, `/candidato/vacantes/${vacante}`);
    await page.getByRole("button", { name: "Postularme" }).click();
    await expect(page).toHaveURL(/\/candidato\/postulaciones\/[0-9a-f-]{36}\?nueva=1$/);
    await expect(page.getByText("¡Listo! Ya te postulaste.")).toBeVisible();
    const postulacion = new URL(page.url()).pathname.split("/").at(-1) ?? "";

    // La empresa la invita a una entrevista.
    for (const p_nuevo_estado of ["vista", "en_revision"]) {
      await laura.llamar("cambiar_estado_postulacion", {
        p_postulacion_id: postulacion,
        p_nuevo_estado,
      });
    }
    const enlace = "https://meet.google.com/abc-defg-hij";
    await laura.llamar("agendar_entrevista", {
      p_postulacion_id: postulacion,
      p_modalidad: "videollamada",
      p_enlace: enlace,
      p_inicia_en: new Date(Date.now() + 72 * 3_600_000).toISOString(),
      p_quien_recibe: "Laura de Prueba",
    });

    // El Inicio la lleva a confirmarla.
    await page.goto("/candidato");
    await page.getByRole("link", { name: /Confirma tu entrevista con E2E Clínica/ }).click();
    await expect(page.getByRole("link", { name: enlace })).toBeVisible();
    await expect(page.getByText("Laura de Prueba")).toBeVisible();
    await expect(page.getByText("Nadie te puede cobrar por una entrevista.")).toBeVisible();
    await expect(page.getByText(/la empresa podrá ver tu celular y tu correo/)).toBeVisible();

    // Compartir: sin menú del celular, copia los datos.
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByRole("button", { name: "Compartir con alguien de confianza" }).click();
    await expect(page.getByText(/^Copiado/)).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(enlace);

    // Hasta que confirma, la empresa no ve su contacto (RN-29).
    const contacto = () =>
      laura.llamar("contacto_de_postulante", { p_postulacion_id: postulacion });
    expect(JSON.stringify(await contacto().catch(() => null))).not.toContain("5512345678");
    await page.getByRole("button", { name: "Confirmo" }).click();
    await expect(page.getByText("Confirmada", { exact: true })).toBeVisible();
    expect(JSON.stringify(await contacto())).toContain("5512345678");

    // Bety escribe y Laura lo lee y contesta desde su panel.
    await page.getByLabel("Tu mensaje").fill("¿Llevo mi cédula original?");
    await page.getByRole("button", { name: "Enviar mensaje" }).click();
    await expect(page.getByText("¿Llevo mi cédula original?")).toBeVisible();
    await expect(page.getByLabel("Tu mensaje")).toHaveValue("");
    const panel = await otraVentana(browser);
    await entrar(panel, deLaura, `/empresa/vacantes/${vacante}/postulantes/${postulacion}`);
    await expect(panel.getByText("¿Llevo mi cédula original?")).toBeVisible();
    await panel.getByLabel("Escribe un mensaje").fill("Sí, original y copia.");
    await panel.getByRole("button", { name: "Enviar", exact: true }).click();
    await expect(panel.getByText("Sí, original y copia.")).toBeVisible();
    await panel.context().close();

    // A Bety le sale como nuevo hasta que lo abre.
    await page.goto("/candidato/postulaciones");
    await expect(page.getByRole("link", { name: /Postulaciones, 1 mensaje nuevo/ })).toBeVisible();
    await page.getByRole("link", { name: /Mensaje nuevo/ }).click();
    await expect(page.getByText("Sí, original y copia.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Postulaciones", exact: true })).toBeVisible();

    // Con todo a la vista, la pantalla sigue siendo accesible.
    expect(
      (await problemasDeAccesibilidad(page)).filter((p) => !PENDIENTES.some((x) => x.test(p))),
    ).toEqual([]);
    await page.screenshot({ path: "resultados/postulacion.png", fullPage: true });
  } finally {
    await borrarEmpresa(empresa);
  }
});

test("pide otro horario y retira su postulación", async ({ page, cuentas }) => {
  test.setTimeout(90_000);
  const [deAna, deLaura] = [await cuentas.crear("candidato"), await cuentas.crear("empresa")];
  const [ana, laura] = [await comoPersona(deAna), await comoPersona(deLaura)];
  const empresa = randomUUID();
  try {
    const { postulacion } = await preparar(empresa, ana, laura);
    await laura.llamar("agendar_entrevista", {
      p_postulacion_id: postulacion,
      p_modalidad: "llamada",
      p_inicia_en: new Date(Date.now() + 72 * 3_600_000).toISOString(),
    });
    await entrar(page, deAna, `/candidato/postulaciones/${postulacion}`);
    await page.getByText("Necesito otro horario").click();
    await page.getByLabel("¿Cuándo puedes? (opcional)").fill("Después de las 3");
    await page.getByRole("button", { name: "Pedir otro horario" }).click();
    await expect(page.getByText("Pediste otro horario")).toBeVisible();
    await expect(page.getByRole("button", { name: "Confirmo" })).toHaveCount(0);
    const [entrevista] = (await laura.leer(
      `entrevistas?select=estado,respuesta&postulacion_id=eq.${postulacion}`,
    )) as object[];
    expect(entrevista).toEqual({ estado: "cambio_pedido", respuesta: "Después de las 3" });

    await laura.llamar("enviar_mensaje", { p_postulacion_id: postulacion, p_texto: "¿El lunes?" });
    await page.getByText("Retirar mi postulación").click();
    await page.getByRole("button", { name: "Sí, retirarla" }).click();
    await expect(page.getByText("Retiraste tu postulación.", { exact: true })).toBeVisible();
    // La conversación se queda para leerla, sin poder escribir.
    await expect(page.getByText("¿El lunes?")).toBeVisible();
    await expect(page.getByText(/aquí ya no se puede escribir/)).toBeVisible();
    await expect(page.getByLabel("Tu mensaje")).toHaveCount(0);
  } finally {
    await borrarEmpresa(empresa);
  }
});
