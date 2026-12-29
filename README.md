# InariMex

Plataforma de reclutamiento (PWA) para Ciudad de México y Estado de México: salud, restaurantes y escuelas.
**Lanzamiento: jueves 11 de febrero de 2027.** Cliente: Luis Pichardo. Desarrollo: HummingX BI.

> Estado (22 dic 2026): cimientos, CV y postulaciones del candidato, y registro, verificación y vacantes de la empresa ya están en `main`. Faltan el panel de administración, correos, pagos, video y staging. El detalle está en [`docs/DECISIONES.md`](docs/DECISIONES.md), sección 1.

## Correr en local

Necesitas Node 24, pnpm 12 (`npm i -g pnpm@12.26.0`) y Docker Desktop abierto.

```
pnpm install
pnpm exec supabase start     # base local; `pnpm exec supabase status` muestra las llaves
pnpm dev                     # http://localhost:5173
```

Antes del primer `pnpm dev`, copia `apps/web/.dev.vars.example` como `apps/web/.dev.vars` y llena los valores.

| Comando | Qué hace |
|---|---|
| `pnpm lint` | Biome: lint y formato (`pnpm format` lo corrige) |
| `pnpm typecheck` | Genera tipos de Wrangler y React Router, y corre TypeScript estricto |
| `pnpm capas` | Revisa las reglas de capas de `docs/ARQUITECTURA.md`, sección 3 |
| `pnpm test` | Pruebas con Vitest |
| `pnpm build` | Build de producción del Worker |
| `pnpm peso` | Después del build: cuánto JavaScript baja cada pantalla (tope de 170 KB). Con `--todas`, la lista completa |
| `pnpm e2e` | Pruebas de punta a punta con Playwright ([`e2e/LEEME.md`](e2e/LEEME.md)) |

El CI corre los primeros cinco en cada PR (`.github/workflows/ci.yml`) y `pnpm e2e` en cada fusión a `main`.

## Empieza aquí

| Documento | Para qué |
|---|---|
| [`docs/DECISIONES.md`](docs/DECISIONES.md) | **Léelo primero.** Decisiones del día a día, lo que falta decidir y pedidos entre partes |
| [`docs/REQUERIMIENTOS.md`](docs/REQUERIMIENTOS.md) | Qué se construye: reglas de negocio, requerimientos funcionales y no funcionales, avisos por correo, identidad visual, pendientes con Luis |
| [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md) | Cómo se construye y quién: diagrama, decisiones (ADR), capas, división en tres partes, escala por etapas, seguridad, hitos de cada día 11. **v1.0 aceptada; manda en lo técnico** |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Reglas de trabajo: ramas, PR, quién revisa qué, pruebas, seguridad por PR, base de datos, agentes de IA |
| [`docs/PRUEBAS-PARTE-A.md`](docs/PRUEBAS-PARTE-A.md) | Revisar la parte A (Candidato) paso a paso, desde cero, en Mac y celular |
| [`docs/pantallas/`](docs/pantallas/) | Prospecto visual: 5 pantallas de escritorio y 2 tableros de la PWA en celular |
| [`docs/reunion-equipo-2026-11-27.pdf`](docs/reunion-equipo-2026-11-27.pdf) | Guía de la llamada del equipo: puntos a decidir uno por uno |

## Contexto

- La identidad visual (paleta, tipografía, logo, zorro) sale de la landing publicada en https://inarimex.com, repo `hummingxbi-source/Landing-InariMex`.
- Los requerimientos parten de la demo de Talentiamex (repo `HummingX-BI/formularios`, carpeta `Talentiamex`), con un cambio importante: **los avisos son por correo, no por WhatsApp**.
- Infraestructura acordada en el contrato: Supabase Pro (migración a AWS solo si hace falta) y Cloudflare para el dominio.
- La app vive en `app.inarimex.com`; la landing se queda en `inarimex.com`.

## Equipo

| Parte | Dueño | Ramas |
|---|---|---|
| A · Candidato | Emmanuel | `a/…` |
| B · Empresa | Juan Pablo | `b/…` |
| C · Plataforma y seguridad | Curiel | `c/…` |

## Reglas de trabajo (resumen)

- Nadie sube directo a `main`: ramas cortas `a/…`, `b/…`, `c/…` y PR con revisión.
- Cada parte es dueña de sus carpetas y tablas. Nadie edita lo de otro sin su aprobación.
- El navegador nunca habla con la base: todo pasa por el Worker, en tres capas (rutas → servicios → repositorios).
- Seguridad primero: permisos centralizados más RLS en todas las tablas, secretos fuera del repo, validación en servidor.
- Todo cambio trae sus pruebas.

Detalle completo en [`CONTRIBUTING.md`](CONTRIBUTING.md).
