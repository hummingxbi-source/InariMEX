# Reglas de trabajo de InariMex

Aplican a los tres socios y a cualquier agente de IA que escriba código en este repo. El porqué de cada decisión técnica está en [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md).

## 1. Quién es dueño de qué

| Parte | Dueño | Rama | Carpetas |
|---|---|---|---|
| **A · Candidato** | Emmanuel | `a/…` | `app/routes/candidato`, `app/features/{cv,postulacion,busqueda}`, `server/dominios/candidato`, `packages/cv-plantillas` |
| **B · Empresa** | Juan Pablo | `b/…` | `app/routes/empresa`, `app/routes/(publico)/empleos`, `app/features/{vacantes,bandeja,talentos,planes}`, `server/dominios/empresa` |
| **C · Plataforma y seguridad** | Curiel | `c/…` | `server/nucleo`, `server/dominios/plataforma`, `app/routes/{admin,api}`, `app/features/{auth,avisos}`, `app/pwa`, `workers`, `packages/{ui,correos}`, `.github`, `docs` |

Las tablas de cada parte están en `docs/ARQUITECTURA.md`, sección 4.

**Regla de oro:** no se edita la carpeta ni la tabla de otra parte sin que su dueño apruebe el PR. Si necesitas algo de otra parte, abre un *issue* y usa mientras el simulador o los datos semilla.

## 2. Ramas

- `main` siempre funciona y siempre está desplegada en staging. **Nadie sube directo a `main`.**
- Una rama por tarea, corta, con el prefijo de tu parte: `a/cv-paso-3`, `b/publicar-vacante`, `c/outbox`.
- Una rama vive **menos de 3 días**. Si la tarea es más grande, se parte.
- Antes de abrir el PR: actualiza tu rama con `main` (`git rebase origin/main`).
- Al fusionar se usa *squash*: un commit por PR en `main`.
- La rama se borra al fusionar.

> **Protección de `main`:** el repo es privado en una cuenta personal, y GitHub solo obliga la protección de ramas y CODEOWNERS en repos privados con plan de pago. Mientras no se contrate, la regla se cumple por acuerdo y el CI es el candado. Pendiente de C: evaluar el plan o mover el repo a una organización.

## 3. Commits

Formato: `parte: qué cambia`, en español y en presente.

```
b: agrega paso 2 de publicar vacante
c: corrige renovación de sesión
a: prueba RLS de cv_versiones
```

## 4. Pull requests

Un PR hace **una** cosa y se puede revisar en 15 minutos. Guía: menos de 400 líneas cambiadas.

**Quién revisa:**

| El PR toca | Revisa |
|---|---|
| Solo carpetas de tu parte | Cualquiera de los otros dos |
| Carpetas o tablas de otra parte | El dueño de esa parte |
| RLS, migraciones, auth, pagos, `server/nucleo`, `.github`, uso de `clienteDeServicio()` | **Los otros dos** |
| `packages/ui` o `packages/esquemas` | C |

**Tiempo de respuesta:** un PR se revisa en menos de 24 horas. Si te urge, avisa en el grupo.

**Un PR se fusiona cuando:**
1. El CI está en verde.
2. Tiene las aprobaciones de la tabla.
3. Cumple la lista de la plantilla del PR.

Quien abre el PR es responsable de lo que contiene, lo haya escrito a mano o con un agente.

## 5. Definición de terminado

Una tarea está terminada cuando:

- [ ] Funciona en staging, en celular (360 px) y en escritorio.
- [ ] Tiene sus pruebas (sección 6) y pasan en CI.
- [ ] Cumple las reglas de seguridad (sección 7).
- [ ] Los textos están en español de México, de "tú", con un solo botón principal por pantalla.
- [ ] Los estados de carga, vacío y error están hechos, no solo el caso feliz.
- [ ] Si cambió un contrato, un flujo o una decisión, el documento correspondiente está actualizado en el mismo PR.

## 6. Pruebas

| Qué escribes | Prueba obligatoria | Herramienta |
|---|---|---|
| Regla de negocio en un servicio | Unitaria: caso normal, límites y caso inválido | Vitest |
| Tabla nueva o política RLS | Una prueba por rol que **intenta leer y escribir datos ajenos** y debe fallar | pgTAP |
| Regla nueva en `permisos.ts` | Unitaria: quién sí y quién no | Vitest |
| Ruta nueva (loader o action) | Que rechace sin sesión, con rol equivocado y con entrada inválida | Vitest |
| Flujo crítico de tu parte | De punta a punta | Playwright |
| Corrección de un error | Primero la prueba que lo reproduce, luego el arreglo | La que aplique |

**Los 6 flujos críticos** (corren en cada fusión a `main`): registro de candidato (A), CV y pago (A), postulación con video (A), publicar vacante (B), mover postulante y agendar (B), suscripción (B). C mantiene la infraestructura de las pruebas y los flujos de inicio de sesión y administración.

Las pruebas no usan servicios reales: usan los simuladores de pagos, correo y video.

**Nunca** se salta una prueba para que pase el CI (`.skip`, comentarla). Si una prueba estorba, se arregla o se discute en el PR.

## 7. Seguridad: lo que se revisa en cada PR

1. **Capas.** Las rutas no consultan la base. Solo `repositorios/` y `nucleo/` importan Supabase.
2. **Permisos.** Toda ruta que toca datos llama a `autorizar` antes del servicio. El dueño del recurso se toma de la sesión, nunca de lo que mande el navegador.
3. **Validación.** Toda entrada pasa por un esquema Zod en el servidor. Toda salida pasa por un esquema que deja fuera lo que ese rol no debe ver.
4. **RLS.** Toda tabla nueva lleva RLS activado y su prueba pgTAP en el mismo PR.
5. **Llave de servicio.** Solo vía `clienteDeServicio()`, solo en `plataforma/` y `nucleo/`, con aprobación de C.
6. **Secretos.** `pnpm secretos` los busca en los archivos y en todo el historial, y corre en cada PR. Ninguno en el repo, en un issue, en un PR ni en un chat con un agente. Van en variables cifradas de Cloudflare. Si uno se filtra: se rota de inmediato y se avisa a C.
7. **Datos personales.** No se escriben en registros ni en Sentry. No se usan datos de personas reales en local, en pruebas ni en capturas.
8. **Dinero.** Montos y precios salen del servidor. Los webhooks verifican firma y son idempotentes.
9. **Dependencias.** Agregar un paquete nuevo se justifica en el PR: qué hace, quién lo mantiene y por qué no basta lo que ya hay.
10. **Sin `GET` que cambie datos** y sin HTML de usuarios sin escapar.

Detalle completo: `docs/ARQUITECTURA.md`, sección 9.

## 8. Base de datos

- Todo cambio de esquema es una migración (`supabase migration new nombre`). Nada se cambia a mano en el tablero de Supabase, ni en staging ni en producción.
- Cada quien crea o altera **sus** tablas. Cambiar una tabla ajena: PR con aprobación de su dueño.
- Las migraciones solo avanzan: una migración ya fusionada no se edita, se corrige con otra.
- Cambios que rompen (borrar o renombrar columna) van en dos pasos: primero se deja de usar, en otro PR se borra.
- Toda consulta de lista lleva límite y paginación por cursor.

## 9. Trabajo con agentes de IA

- El agente lee `AGENTS.md` y `docs/DECISIONES.md` antes de escribir. Dile en qué parte trabajas.
- Toda decisión nueva o pedido a otra parte se anota en `docs/DECISIONES.md` en el mismo PR, en lugar de solo avisar por el grupo.
- El agente trabaja en tu rama y abre PR. No fusiona ni sube a `main`.
- Lee el código que generó antes de pedir revisión: quien abre el PR lo firma.
- No le pegues secretos ni datos de usuarios reales.
- Si el agente propone algo que contradice `docs/ARQUITECTURA.md`, no se hace por la libre: se propone un ADR.

## 10. Ritmo del equipo

- **Viernes, 20 minutos:** qué se terminó, qué se traba, qué hay que preguntarle a Luis.
- **Día 11 de cada mes:** llamada con Luis con algo visual funcionando en staging. Notas y transcripción al repo en `docs/reuniones/`.
- **Dudas de negocio:** se anotan en `docs/REQUERIMIENTOS.md`, sección 11, no se resuelven suponiendo.

## 11. Si algo sale mal

- **Se rompió `main` o staging:** quien lo rompió lo revierte primero (`git revert`) y lo arregla después en una rama.
- **Sospecha de problema de seguridad** (llave filtrada, dato expuesto, acceso raro): avisa a C y al grupo de inmediato, antes de intentar arreglarlo. Procedimiento en `docs/operacion.md`.
- **Producción caída:** se regresa a la última etiqueta `v*` que funcionaba y luego se investiga.
