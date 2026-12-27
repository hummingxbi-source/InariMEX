import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { type Cuenta, type comoPersona, guardar } from "./base";
import { entrar, expect } from "./prueba";
import { codigoTotp } from "./segundoFactor";

/** Entra como administrador, activa el segundo factor y llega al panel. */
export async function entrarAlPanel(page: Page, admin: Cuenta) {
  await entrar(page, admin);
  await page.getByRole("button", { name: "Ya la tengo, seguir" }).click();
  await page.getByText("No puedo escanearlo").click();
  const clave = ((await page.locator("code").textContent()) ?? "").trim();
  await page.getByLabel("Código de 6 números").fill(codigoTotp(clave));
  await page.getByRole("button", { name: "Activar y entrar" }).click();
  await expect(page).toHaveURL("/admin");
}

/** Empresa verificada con una vacante, y una postulación ya en revisión. Devuelve las dos. */
export async function preparar(
  empresa: string,
  ana: Awaited<ReturnType<typeof comoPersona>>,
  laura: Awaited<ReturnType<typeof comoPersona>>,
) {
  const vacante = randomUUID();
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
  return { postulacion, vacante };
}
