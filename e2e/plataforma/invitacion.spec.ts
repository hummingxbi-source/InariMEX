import { randomUUID } from "node:crypto";
import { borrarEmpresa, comoPersona, guardar } from "../apoyo/base";
import { correoDe } from "../apoyo/correo";
import { preparar } from "../apoyo/escenario";
import { entrar, expect, test } from "../apoyo/prueba";

// Parte C: el candidato se entera de que lo invitaron (NT-08, D-158) y elige qué correos recibe.
test("la invitación llega por correo y a la campana, y se puede apagar aparte", async ({
  page,
  request,
  cuentas,
}) => {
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
      sueldo_min: 9000,
      turnos: ["matutino"],
      visible: true,
    });
    await laura.llamar("activar_prueba_gratis", { p_plan_id: "basico" });
    await laura.llamar("invitar_candidato", { p_vacante_id: vacante, p_candidato_id: bety.id });

    const correo = await correoDe(request, deBety.correo, /te invita a postularte/);
    expect(correo.texto).toContain("Enfermería de prueba en Toluca");
    expect(correo.texto).toContain(`/candidato/vacantes/${vacante}`);
    expect(correo.texto).toContain("/avisos/baja/");

    await entrar(page, deBety, "/avisos");
    await page.getByRole("link", { name: /te invita a postularte/ }).click();
    await expect(page).toHaveURL(new RegExp(`/candidato/vacantes/${vacante}`));

    await page.goto("/avisos/preferencias");
    const paraTi = page.getByRole("group", { name: "¿Te avisamos de vacantes para ti?" });
    await paraTi.getByText("No", { exact: true }).click();
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText("Guardamos tu elección.")).toBeVisible();
    await page.reload();
    await expect(paraTi.getByRole("radio", { name: /^No/ })).toBeChecked();
    await expect(
      page
        .getByRole("group", { name: /mueva tu postulación/ })
        .getByRole("radio", { name: /^Sí, avísame/ }),
    ).toBeChecked();
    await page.screenshot({ path: "resultados/preferencias.png", fullPage: true });
  } finally {
    await borrarEmpresa(empresa);
  }
});
