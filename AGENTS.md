# Instrucciones para agentes (Claude, Codex, Cursor, Copilot…)

Antes de proponer o escribir código en este repo:

1. Lee `docs/REQUERIMIENTOS.md` (qué se construye) y `docs/ARQUITECTURA.md` (cómo y quién). Si un cambio contradice alguno, dilo antes de hacerlo.
2. Pregunta o deduce en qué **parte** trabaja la persona (A Candidato, B Empresa, C Plataforma y seguridad) y **no edites carpetas ni tablas de otra parte** sin avisarle (sección 4 de `ARQUITECTURA.md`).
3. Seguridad no negociable (sección 9 de `ARQUITECTURA.md`):
   - Toda tabla nueva lleva RLS y su prueba pgTAP.
   - Nunca uses la llave de servicio de Supabase en código que llegue al navegador.
   - Valida toda entrada con Zod en el servidor.
   - Nunca escribas secretos en el repo.
4. Textos de la interfaz en español de México, trato de "tú", sin tecnicismos. Un solo botón principal por pantalla.
5. Identidad visual: tokens de `REQUERIMIENTOS.md` sección 9. Respeta la lista de cosas a evitar (RNF-04).
6. Los avisos van por **correo** (outbox), no por WhatsApp.
7. Trabaja en ramas `a/…`, `b/…` o `c/…` y abre PR; no subas directo a `main`.
