# Instrucciones para agentes (Claude, Codex, Cursor, Copilot…)

Antes de proponer o escribir código en este repo:

0. **Lee primero `docs/DECISIONES.md`**: decisiones recientes, lo que falta decidir y lo que cada parte le pide a otra. Si tu tarea toca algo de ahí, síguelo. Si tomas una decisión o necesitas algo de otra parte, anótalo ahí en el mismo PR (instrucciones al inicio del archivo).
1. Lee `docs/ARQUITECTURA.md` (cómo se construye; manda en lo técnico), `CONTRIBUTING.md` (reglas de trabajo) y `docs/REQUERIMIENTOS.md` (qué se construye). Si un cambio contradice alguno, dilo antes de hacerlo.
2. Pregunta o deduce en qué **parte** trabaja la persona y **no edites carpetas ni tablas de otra parte** sin avisarle:
   - **A · Candidato:** Emmanuel, ramas `a/…`
   - **B · Empresa:** Juan Pablo, ramas `b/…`
   - **C · Plataforma y seguridad:** Curiel, ramas `c/…`
3. Capas (sección 3 de `ARQUITECTURA.md`):
   - El navegador **nunca** habla con Supabase. Todo pasa por el Worker.
   - Rutas → servicios de dominio → repositorios. Solo `repositorios/` y `server/nucleo/` importan `@supabase/*`.
   - Las rutas no tienen reglas de negocio; los servicios no leen cookies; los repositorios no deciden permisos.
4. Seguridad no negociable (sección 9 de `ARQUITECTURA.md`):
   - Toda ruta que toca datos llama a `autorizar` antes del servicio. El dueño del recurso sale de la sesión, nunca del navegador.
   - Toda tabla nueva lleva RLS y su prueba pgTAP en el mismo PR.
   - Usa `clienteDeUsuario(sesion)` por defecto. `clienteDeServicio()` solo en `server/dominios/plataforma` y `server/nucleo`, y avisa que requiere aprobación de C.
   - Valida toda entrada con Zod en el servidor y filtra la salida con un esquema por rol.
   - Nunca escribas secretos ni datos de personas reales en el repo.
5. Pruebas: todo cambio trae las suyas (tabla en `CONTRIBUTING.md`, sección 6). No uses `.skip` para pasar el CI.
6. Textos de la interfaz en español de México, trato de "tú", sin tecnicismos. Un solo botón principal por pantalla.
7. Identidad visual: tokens de `REQUERIMIENTOS.md` sección 9 y la guía del zorro en `docs/IDENTIDAD.md` (el zorro habla en primera persona, la colita marca las esperas y solo se usa la paleta). Respeta la lista de cosas a evitar (RNF-04).
8. Los avisos van por **correo** (outbox), no por WhatsApp.
9. Trabaja en ramas `a/…`, `b/…` o `c/…` y abre PR; no subas ni fusiones a `main`.
