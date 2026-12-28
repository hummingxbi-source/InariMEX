# Pruebas de punta a punta

Abren la app en un navegador y hacen lo mismo que una persona, en celular (360 px) y en escritorio. Corren contra el build real y tu Supabase local, nunca contra staging ni producción.

## Correrlas

1. La primera vez, baja el navegador: `pnpm --filter @inarimex/e2e exec playwright install --only-shell chromium`
2. Ten Docker prendido con `pnpm exec supabase start`, y **apaga `pnpm dev`** (usan el mismo puerto).
3. `pnpm e2e`

Una sola: `pnpm e2e recuperar`. Solo en celular: `pnpm e2e --project=celular`. Necesitan internet, por Turnstile.

En GitHub corren en cada fusión a `main` (`.github/workflows/punta-a-punta.yml`).

## Agregar las tuyas

Cada parte en su carpeta: `candidato/` (A), `empresa/` (B), `plataforma/` (C). Los flujos que tocan a cada quien están en `CONTRIBUTING.md`, sección 6.

```ts
import { entrar, expect, test } from "../apoyo/prueba";

test("mi flujo", async ({ page, cuentas }) => {
  await entrar(page, await cuentas.crear("candidato"));
  await expect(page).toHaveURL(/\/candidato/);
});
```

- **Cuentas:** siempre con `cuentas.crear(rol)` o `cuentas.nueva()`. Se borran solas al terminar. No uses las de la semilla: otra prueba, o tú, puede estar usándolas.
- **Correos:** `codigoDelCorreo(correo)` y `enlaceDelCorreo(correo)`, de `apoyo/correo`.
- **Busca por lo que la persona ve** (`getByRole`, `getByLabel`), no por clases.
- **Sin esperas fijas ni reintentos.** `expect` ya espera; si una prueba falla a veces, hay algo que arreglar.

## Accesibilidad

`problemasDeAccesibilidad(page)`, de `apoyo/accesibilidad.ts`, revisa la pantalla abierta y devuelve los problemas, uno por renglón. Las pantallas sin datos están en `plataforma/accesibilidad.spec.ts` y las que los piden, de las tres partes, en `accesibilidad-completa.spec.ts`. **Si agregas una pantalla, agrégala ahí:** una prueba falla si falta. Lo que ya se sabe que está mal vive en `PENDIENTES`, en `apoyo/accesibilidad.ts`; al corregir algo, quita su renglón.
