import { randomUUID } from "node:crypto";
import { problemasDeAccesibilidad } from "../apoyo/accesibilidad";
import { borrarEmpresa, guardar } from "../apoyo/base";
import { entrarAlPanel } from "../apoyo/escenario";
import { expect, test } from "../apoyo/prueba";

// Parte C: el panel marca lo que lleva más de 1 día hábil y la tarea corre (D-156). Cuándo sale el
// correo depende de la hora: eso lo prueba la base (90_recordar_atrasos).
test("el panel marca lo atrasado y la tarea de administradores corre", async ({
  page,
  cuentas,
}) => {
  const [vieja, nueva] = [randomUUID(), randomUUID()];
  const nombre = (id: string) => `E2E Empresa ${id.slice(0, 8)}`;
  try {
    for (const [id, dias] of [
      [vieja, 9],
      [nueva, 0],
    ] as const) {
      await guardar("organizaciones", {
        id,
        nombre_comercial: nombre(id),
        tipo: "pyme",
        sector: "salud",
        municipio: "Toluca",
        estado_verificacion: "en_revision",
      });
      await guardar("verificaciones", {
        organizacion_id: id,
        tipo: "resolucion",
        resultado: "enviada",
        creado_en: new Date(Date.now() - dias * 86_400_000).toISOString(),
      });
    }
    await entrarAlPanel(page, await cuentas.crear("admin"));
    await expect(page.locator("li", { hasText: nombre(vieja) })).toContainText("Con atraso");
    await expect(page.locator("li", { hasText: nombre(nueva) })).not.toContainText("Con atraso");
    expect(await problemasDeAccesibilidad(page)).toEqual([]);
    await page.screenshot({ path: "resultados/atrasos.png", fullPage: true });

    const cron = encodeURIComponent("0 0-2,14-23 * * *");
    const tarea = await page.request.get(`/cdn-cgi/handler/scheduled?cron=${cron}`);
    expect(tarea.ok()).toBe(true);
    expect(await tarea.text()).toBe("ok");
  } finally {
    await borrarEmpresa(vieja);
    await borrarEmpresa(nueva);
  }
});
