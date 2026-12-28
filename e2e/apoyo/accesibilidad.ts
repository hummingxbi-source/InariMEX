import { AxeBuilder } from "@axe-core/playwright";
import type { Page } from "@playwright/test";

/** Lo que exige RNF-06: WCAG 2.2 nivel AA. */
const NORMAS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"];
/** Áreas de toque de RNF-06, en píxeles. Más que los 24 de la norma. */
const TOQUE = 44;
const TURNSTILE = 'iframe[src*="challenges.cloudflare.com"]';

/**
 * Lo que falta corregir en pantallas de A y de B. Cada uno tiene su pedido en DECISIONES.md (D-128 y
 * D-167). No agregues más: si ya lo corregiste, quita su renglón.
 */
export const PENDIENTES = [
  // Parte A
  /difícil de tocar: a "(Ir a mi inicio|← |Ver la vacante)/,
  /^\/candidato\S* difícil de tocar: a "Inicio"/,
  /^\/candidato\/vacantes\/:id difícil de tocar: a "E2E Clínica/,
  /^\/candidato label-content-name-mismatch/,
  /^\/candidato\/cv(\/diseno|\/listo)? color-contrast/,
  // Parte B
  /^\/empresa\S* difícil de tocar: \S+ ".+" mide 216×40/,
  /^\/empresa\/talento\/:candidatoId difícil de tocar: a "Volver a la búsqueda"/,
  /^\/empresa\/(verificacion|vacantes\/:id(\/revisar)?) (definition-list|dlitem)/,
  /^\/empresa\/(sucursales\/nueva|verificacion\/domicilio) (target-size|difícil de tocar: summary)/,
  /^\/empresa\/sucursales\/nueva se sale a lo ancho/,
  /^\/empresa(\/vacantes)? foco invisible: a "Enfermería/,
];

/**
 * Problemas de accesibilidad de la pantalla abierta, uno por renglón: lo que mide axe, los controles
 * difíciles de tocar, lo que se sale a lo ancho y lo que no se ve al llegar con el teclado.
 *
 * Una lista vacía no prueba que la pantalla sea accesible: el orden, los textos y el uso con lector
 * de pantalla los revisa una persona.
 */
export async function problemasDeAccesibilidad(page: Page): Promise<string[]> {
  // Con las animaciones a medias, axe mide colores que no son los finales.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))),
  );
  const { violations, passes } = await new AxeBuilder({ page })
    .withTags(NORMAS)
    // El cuadro de Turnstile es de Cloudflare.
    .exclude(TURNSTILE)
    .analyze();
  if (passes.length === 0) throw new Error("axe no revisó nada; ¿cargó la pantalla?");
  const deAxe = violations.flatMap((v) =>
    v.nodes.map((n) => {
      const detalle = n.failureSummary?.split("\n")[1]?.trim() ?? v.help;
      return `${v.id}: ${n.target.join(" ")} · ${detalle}`;
    }),
  );
  return [...deAxe, ...(await medidas(page)), ...(await sinFocoVisible(page))];
}

function medidas(page: Page): Promise<string[]> {
  return page.evaluate((minimo) => {
    const problemas: string[] = [];
    const sobra = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    if (sobra > 0) problemas.push(`se sale a lo ancho: ${sobra} px`);

    for (const control of document.querySelectorAll<HTMLElement>(
      "a[href], button, summary, select, textarea, input:not([type=hidden])",
    )) {
      if (!control.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      // Un enlace dentro de un renglón de texto mide lo que mide el texto (WCAG 2.5.8 lo exceptúa).
      if (control.matches("a") && getComputedStyle(control).display === "inline") continue;
      // Una casilla se toca también por su etiqueta: cuenta la más grande de las dos.
      const etiquetas =
        "labels" in control ? [...((control as HTMLInputElement).labels ?? [])] : [];
      const cajas = [control, ...etiquetas].map((e) => e.getBoundingClientRect());
      const alto = Math.max(...cajas.map((c) => c.height));
      const ancho = Math.max(...cajas.map((c) => c.width));
      // Lo de 1 px es solo para lectores de pantalla.
      if (ancho <= 1 || alto <= 1) continue;
      if (alto < minimo - 0.5 || ancho < minimo - 0.5) {
        const nombre = control.getAttribute("aria-label") ?? control.textContent ?? "";
        const cual = nombre.trim().slice(0, 40) || control.getAttribute("name") || control.id;
        problemas.push(
          `difícil de tocar: ${control.tagName.toLowerCase()} "${cual}" mide ${Math.round(ancho)}×${Math.round(alto)}`,
        );
      }
    }
    return problemas;
  }, TOQUE);
}

/** Recorre la pantalla con Tab y anota lo que recibe el foco sin que se note. */
async function sinFocoVisible(page: Page): Promise<string[]> {
  const problemas = new Set<string>();
  // Cómo se ve cada control sin el foco. El foco puede dibujarse en él o en lo que lo envuelve.
  const antes = await page.evaluateHandle(async () => {
    (document.activeElement as HTMLElement | null)?.blur();
    // Sin esta espera, el navegador todavía da los colores de cuando tenía el foco.
    await new Promise((listo) => requestAnimationFrame(() => requestAnimationFrame(listo)));
    const aspecto = (control: Element) =>
      [control, control.parentElement, control.nextElementSibling, control.closest("label")]
        .filter((e): e is Element => e !== null)
        .map((e) => {
          const s = getComputedStyle(e);
          const contorno = s.outlineStyle === "none" ? "" : `${s.outlineWidth} ${s.outlineColor}`;
          return [contorno, s.boxShadow, s.borderColor, s.backgroundColor, s.textDecorationLine];
        })
        .join("|");
    const controles = document.querySelectorAll(
      "a[href], button, summary, select, textarea, input",
    );
    return { aspecto, vistas: new Map([...controles].map((c) => [c, aspecto(c)])) };
  });
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    const invisible = await antes.evaluate(async ({ aspecto, vistas }) => {
      await new Promise((listo) => requestAnimationFrame(() => requestAnimationFrame(listo)));
      const e = document.activeElement as HTMLElement | null;
      const sinFoco = e && vistas.get(e);
      // Turnstile guarda sus controles aparte y aquí no se ven.
      if (!e || sinFoco === undefined || aspecto(e) !== sinFoco) return null;
      // En una fecha, el foco puede estar en el ícono del calendario: ese lo dibuja el navegador.
      if (!e.matches(":focus")) return null;
      const nombre = (e.textContent || e.getAttribute("name") || e.id).trim().slice(0, 40);
      return `${e.tagName.toLowerCase()} "${nombre}"`;
    });
    if (invisible) problemas.add(`foco invisible: ${invisible}`);
  }
  return [...problemas];
}
