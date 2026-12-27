import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { PENDIENTES, problemasDeAccesibilidad } from "../apoyo/accesibilidad";
import { borrarEmpresa, borrarVideos, comoPersona, guardar } from "../apoyo/base";
import { entrar, expect, test } from "../apoyo/prueba";

// Parte C: el video de la postulación (RF-35, RN-16), con el simulador de Cloudflare Stream. La
// pantalla que graba es de A: aquí se graba un dibujo y se manda igual que lo hace `subirVideo`.

/** Graba un segundo en el navegador y lo sube. Devuelve lo que contestó cada paso. */
function grabarYSubir(page: Page, vacanteId: string) {
  return page.evaluate(async (vacante) => {
    const lienzo = document.createElement("canvas");
    const dibujo = lienzo.getContext("2d");
    const grabadora = new MediaRecorder(lienzo.captureStream(10));
    const partes: Blob[] = [];
    grabadora.ondataavailable = (e) => partes.push(e.data);
    const fin = new Promise((listo) => {
      grabadora.onstop = listo;
    });
    grabadora.start();
    for (let i = 0; i < 10; i++) {
      dibujo?.fillRect(i * 10, 0, 10, 100);
      await new Promise((listo) => setTimeout(listo, 100));
    }
    grabadora.stop();
    await fin;

    const preguntar = async (datos: Record<string, string>) => {
      const r = await fetch("/video/subir", { method: "POST", body: new URLSearchParams(datos) });
      return (await r.json()) as { tipo: string; uid: string; url: string };
    };
    const subida = await preguntar({ paso: "pedir", vacanteId: vacante });
    if (subida.tipo !== "sube") return { subida, envio: 0, antes: "", despues: "" };
    const antes = await preguntar({ paso: "confirmar", uid: subida.uid });
    const cuerpo = new FormData();
    cuerpo.append("file", new Blob(partes, { type: "video/webm" }), "video");
    const envio = await fetch(subida.url, { method: "POST", body: cuerpo });
    const despues = await preguntar({ paso: "confirmar", uid: subida.uid });
    return { subida, envio: envio.status, antes: antes.tipo, despues: despues.tipo };
  }, vacanteId);
}

/** El video se puede reproducir: el navegador ya leyó su tamaño. */
const seVe = (page: Page) =>
  expect
    .poll(() => page.locator("video").evaluate((v) => (v as HTMLVideoElement).videoWidth))
    .toBeGreaterThan(0);

async function sinProblemas(page: Page) {
  const problemas = await problemasDeAccesibilidad(page);
  expect(problemas.filter((p) => !PENDIENTES.some((q) => q.test(p)))).toEqual([]);
}

test("grabar el video, postularse, y que solo lo vea la empresa cuando revisa", async ({
  page,
  browser,
  cuentas,
}) => {
  const [deAna, deLaura, deOtra] = [
    await cuentas.crear("candidato"),
    await cuentas.crear("empresa"),
    await cuentas.crear("candidato"),
  ];
  const [ana, laura] = [await comoPersona(deAna), await comoPersona(deLaura)];
  const empresa = randomUUID();
  const vacante = randomUUID();
  const videos: string[] = [];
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
      pide_video: true,
      pregunta_video: "¿Por qué te interesa?",
    });
    await guardar("candidatos", {
      perfil_id: ana.id,
      municipio: "Toluca",
      sector: "salud",
      sueldo_min: 9000,
      turnos: ["matutino"],
    });

    await entrar(page, deAna);
    await expect(page).toHaveURL(/\/candidato/);
    await expect(ana.llamar("postularme", { p_vacante_id: vacante })).rejects.toThrow(
      "falta_video",
    );
    const primero = await grabarYSubir(page, vacante);
    videos.push(primero.subida.uid);
    expect(primero).toMatchObject({ envio: 200, antes: "falta", despues: "listo" });
    // Puede repetirlo antes de mandarlo.
    const segundo = await grabarYSubir(page, vacante);
    videos.push(segundo.subida.uid);
    expect(segundo.despues).toBe("listo");

    const postulacion = await ana.llamar("postularme", { p_vacante_id: vacante });
    const repetido = await grabarYSubir(page, vacante);
    expect(repetido.subida.tipo).toBe("ya_postulado");

    await page.goto(`/video/${postulacion}`);
    await expect(page.getByRole("heading", { level: 1, name: "Tu video" })).toBeVisible();
    await seVe(page);
    await sinProblemas(page);

    // Otra persona no sabe ni que existe, y tampoco puede confirmar el video ajeno.
    const otra = await (await browser.newContext()).newPage();
    await entrar(otra, deOtra);
    await expect(otra).toHaveURL(/\/candidato/);
    expect((await otra.goto(`/video/${postulacion}`))?.status()).toBe(404);
    const ajeno = await otra.request.post("/video/subir", {
      form: { paso: "confirmar", uid: primero.subida.uid },
      headers: { Origin: new URL(otra.url()).origin },
    });
    expect(await ajeno.json()).toEqual({ tipo: "falta" });
    await otra.context().close();

    const deEmpresa = await (await browser.newContext()).newPage();
    await entrar(deEmpresa, deLaura, `/video/${postulacion}`);
    await expect(deEmpresa).toHaveURL(new RegExp(`/video/${postulacion}`));
    await expect(deEmpresa.locator("video")).toHaveCount(0);
    for (const p_nuevo_estado of ["vista", "en_revision"]) {
      await laura.llamar("cambiar_estado_postulacion", {
        p_postulacion_id: postulacion,
        p_nuevo_estado,
      });
    }
    await deEmpresa.reload();
    await expect(
      deEmpresa.getByRole("heading", { level: 1, name: "Video de la postulación" }),
    ).toBeVisible();
    await seVe(deEmpresa);
    await sinProblemas(deEmpresa);
    await deEmpresa.context().close();
  } finally {
    await borrarVideos(videos);
    await borrarEmpresa(empresa);
  }
});
