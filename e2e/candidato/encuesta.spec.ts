import { randomUUID } from "node:crypto";
import { PENDIENTES, problemasDeAccesibilidad } from "../apoyo/accesibilidad";
import { borrarEmpresa, comoPersona, completarCv, guardar } from "../apoyo/base";
import { preparar } from "../apoyo/escenario";
import { entrar, expect, test } from "../apoyo/prueba";

const DIA = 24 * 3_600_000;

// RF-101, D-193: un día después de la entrevista cuenta cómo le fue; si algo estuvo mal, le llega a Luis
// y la empresa no se entera.
test("contesta la encuesta después de su entrevista", async ({ page, cuentas }) => {
  test.setTimeout(90_000);
  const [deAna, deLaura] = [await cuentas.crear("candidato"), await cuentas.crear("empresa")];
  const [ana, laura] = [await comoPersona(deAna), await comoPersona(deLaura)];
  const empresa = randomUUID();
  try {
    const { postulacion } = await preparar(empresa, ana, laura);
    await completarCv(ana.id);
    await guardar("entrevistas", {
      postulacion_id: postulacion,
      organizacion_id: empresa,
      numero: 1,
      modalidad: "llamada",
      inicia_en: new Date(Date.now() - 2 * DIA).toISOString(),
      estado: "confirmada",
    });

    await entrar(page, deAna, "/candidato");
    await page.getByRole("link", { name: /¿Cómo te fue en tu entrevista con E2E Clínica/ }).click();
    await expect(page).toHaveURL(`/candidato/postulaciones/${postulacion}/encuesta`);
    await expect(page.getByText(/La empresa nunca sabe qué contestaste/)).toBeVisible();

    // Las demás salen cuando dice que sí se hizo.
    const respeto = page.getByRole("group", { name: "¿Te trataron con respeto?" });
    await expect(respeto).toHaveCount(0);
    const contestar = (pregunta: string, respuesta: string) =>
      page.getByRole("group", { name: pregunta }).getByText(respuesta, { exact: true }).click();
    await contestar("¿Se hizo la entrevista?", "Sí");
    await contestar("¿Fue en el lugar o por el medio acordado?", "Sí");
    await contestar("¿El puesto y el sueldo eran como se anunciaron?", "Cambió algo");
    await contestar("¿Te trataron con respeto?", "Más o menos");
    await contestar("¿Te pidieron dinero o quedarse con tus documentos?", "Sí");
    await contestar("¿Te sentiste seguro o segura?", "Sí");
    expect(
      (await problemasDeAccesibilidad(page)).filter((p) => !PENDIENTES.some((x) => x.test(p))),
    ).toEqual([]);
    await page.screenshot({ path: "resultados/encuesta.png", fullPage: true });
    await page.getByRole("button", { name: "Enviar" }).click();

    await expect(page).toHaveURL(`/candidato/postulaciones/${postulacion}?encuesta=revision`);
    await expect(page.getByText(/La empresa no sabe que fuiste tú/)).toBeVisible();
    await expect(page.getByRole("link", { name: /¿Cómo te fue en tu entrevista/ })).toHaveCount(0);
    // Ya contestada, la pantalla regresa a la postulación.
    await page.goto(`/candidato/postulaciones/${postulacion}/encuesta`);
    await expect(page).toHaveURL(`/candidato/postulaciones/${postulacion}`);
    // Nada de esto le sale a la empresa.
    expect(await laura.llamar("reportes_de_mi_empresa", {})).toEqual([]);
  } finally {
    await borrarEmpresa(empresa);
  }
});

test("a los 15 días le pregunta si le respondieron", async ({ page, cuentas }) => {
  test.setTimeout(90_000);
  const [deAna, deLaura] = [await cuentas.crear("candidato"), await cuentas.crear("empresa")];
  const [ana, laura] = [await comoPersona(deAna), await comoPersona(deLaura)];
  const empresa = randomUUID();
  try {
    const { postulacion } = await preparar(empresa, ana, laura);
    await guardar("entrevistas", {
      postulacion_id: postulacion,
      organizacion_id: empresa,
      numero: 1,
      modalidad: "llamada",
      inicia_en: new Date(Date.now() - 16 * DIA).toISOString(),
      estado: "realizada",
    });
    await ana.llamar("contestar_encuesta", {
      p_postulacion_id: postulacion,
      p_se_hizo: "si",
      p_como_se_acordo: true,
      p_como_se_anuncio: "si",
      p_con_respeto: "si",
      p_pidieron_dinero: false,
      p_se_sintio_seguro: true,
    });
    await entrar(page, deAna, `/candidato/postulaciones/${postulacion}`);
    await page.getByRole("link", { name: /te dio una respuesta/ }).click();
    await page.getByText("No", { exact: true }).click();
    await page.getByRole("button", { name: "Enviar" }).click();
    await expect(page.getByText(/¡Gracias por contarnos!/)).toBeVisible();
    await expect(page.getByRole("link", { name: /te dio una respuesta/ })).toHaveCount(0);
  } finally {
    await borrarEmpresa(empresa);
  }
});
