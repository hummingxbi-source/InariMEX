import { randomUUID } from "node:crypto";
import { borrarEmpresa, comoPersona, guardar } from "../apoyo/base";
import { correrTarea } from "../apoyo/correo";
import { preparar } from "../apoyo/escenario";
import { entrar, expect, test } from "../apoyo/prueba";

// Parte C: la tarea diaria le avisa al candidato de vacantes nuevas (NT-07, D-159). El correo sale a
// las 8:00: la hora la prueba la base (92_resumen_de_vacantes).
test("la tarea diaria deja un solo aviso de vacantes nuevas", async ({
  page,
  request,
  cuentas,
}) => {
  const [deAna, deBety] = [await cuentas.crear("candidato"), await cuentas.crear("candidato")];
  const [ana, bety] = [await comoPersona(deAna), await comoPersona(deBety)];
  const laura = await comoPersona(await cuentas.crear("empresa"));
  const empresa = randomUUID();
  try {
    const { vacante } = await preparar(empresa, ana, laura);
    await guardar("candidatos", {
      perfil_id: bety.id,
      municipio: "Toluca",
      sector: "salud",
      sueldo_min: 9000,
      turnos: ["matutino"],
    });
    await correrTarea(request, "0 13 * * *");
    await correrTarea(request, "0 13 * * *");

    await entrar(page, deBety, "/avisos");
    const aviso = page.getByRole("link", { name: /para ti|te pueden quedar/ });
    await expect(aviso).toHaveCount(1);
    await aviso.click();
    await expect(page).toHaveURL(/\/candidato\/vacantes/);
    await page.goto(`/candidato/vacantes/${vacante}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Enfermería de prueba");
  } finally {
    await borrarEmpresa(empresa);
  }
});
