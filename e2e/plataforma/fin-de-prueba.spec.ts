import { randomUUID } from "node:crypto";
import { borrarEmpresa, comoPersona, terminarPruebaEn } from "../apoyo/base";
import { correoDe, correrTarea } from "../apoyo/correo";
import { preparar } from "../apoyo/escenario";
import { entrar, expect, test } from "../apoyo/prueba";

// Parte C: el dueño se entera de que su prueba gratis está por terminar (NT-13, D-160).
test("avisa una vez que la prueba gratis está por terminar", async ({ page, request, cuentas }) => {
  const deLaura = await cuentas.crear("empresa");
  const laura = await comoPersona(deLaura);
  const ana = await comoPersona(await cuentas.crear("candidato"));
  const empresa = randomUUID();
  try {
    await preparar(empresa, ana, laura);
    await laura.llamar("activar_prueba_gratis", { p_plan_id: "basico" });
    await terminarPruebaEn(empresa, new Date(Date.now() + 3 * 86_400_000));
    await correrTarea(request, "0 13 * * *");
    await correrTarea(request, "0 13 * * *");

    const correo = await correoDe(request, deLaura.correo, /^Tu prueba gratis termina en 3 días/);
    expect(correo.texto).toContain("tu vacante publicada");

    await entrar(page, deLaura, "/avisos");
    const aviso = page.getByRole("link", { name: /Tu prueba gratis termina en 3 días/ });
    await expect(aviso).toHaveCount(1);
    await aviso.click();
    await expect(page).toHaveURL(/\/empresa\/plan/);
    await expect(page.getByText("Tu prueba termina el")).toBeVisible();
  } finally {
    await borrarEmpresa(empresa);
  }
});
