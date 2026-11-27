# InariMex

Plataforma de reclutamiento (PWA) para Ciudad de México y Estado de México: salud, restaurantes y escuelas.
**Lanzamiento: jueves 11 de febrero de 2027.** Cliente: Luis Pichardo. Desarrollo: HummingX BI.

> Estado: **arranque**. Todavía no hay código; este repo tiene la base de requerimientos, la propuesta de arquitectura y las pantallas de referencia.

## Empieza aquí

| Documento | Para qué |
|---|---|
| [`docs/REQUERIMIENTOS.md`](docs/REQUERIMIENTOS.md) | Qué se construye: reglas de negocio, requerimientos funcionales y no funcionales, avisos por correo, identidad visual, pendientes con Luis |
| [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md) | Cómo se construye y quién: decisiones (ADR), división en tres partes, hitos de cada día 11, seguridad. **Es una propuesta por validar** |
| [`docs/pantallas/`](docs/pantallas/) | Prospecto visual: 5 pantallas de escritorio y 2 tableros de la PWA en celular |
| [`docs/reunion-equipo-2026-11-27.pdf`](docs/reunion-equipo-2026-11-27.pdf) | Guía de la llamada del equipo: puntos a decidir uno por uno |

## Contexto

- La identidad visual (paleta, tipografía, logo, zorro) sale de la landing publicada en https://inarimex.com, repo `hummingxbi-source/Landing-InariMex`.
- Los requerimientos parten de la demo de Talentiamex (repo `HummingX-BI/formularios`, carpeta `Talentiamex`), con un cambio importante: **los avisos son por correo, no por WhatsApp**.
- Infraestructura acordada en el contrato: Supabase Pro (migración a AWS solo si hace falta) y Cloudflare para el dominio.

## Reglas de trabajo (resumen)

- Nadie sube directo a `main`: ramas cortas `a/…`, `b/…`, `c/…` y PR con revisión.
- Cada parte (A Candidato, B Empresa, C Plataforma y seguridad) es dueña de sus carpetas y tablas. Ver `docs/ARQUITECTURA.md` sección 4.
- Seguridad primero: RLS en todas las tablas, secretos fuera del repo, validación en servidor.
