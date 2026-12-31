# Plan de la parte C (Plataforma y seguridad), desde el 27 de diciembre

**Dueño:** Curiel · **Escrito:** 27 de diciembre de 2026, sobre `c/evidencia-en-reportes` (PR #121).

Es la guía de quien programa la parte C. **Antes de cada sesión, lee la sección 1 (en qué va) y la del módulo que toca.** Al terminar un paso, márcalo aquí en el mismo commit. `AGENTS.md`, `ARQUITECTURA.md` y `DECISIONES.md` mandan sobre este documento.

## 1. En qué va

| # | Módulo | Rama | Decisión | Migración | pgTAP | Estado |
|---|---|---|---|---|---|---|
| 1 | Bandeja de headhunting (RF-71, NT-18, NT-19) | `c/bandeja-headhunting` | D-154 | `20261227210000` | `88` | **Hecho**, [#122](https://github.com/hummingxbi-source/InariMEX/pull/122) |
| 2 | Terna de headhunting (RF-72) | `c/terna-headhunting` | D-155 | `20261227220000` | `89` | **Hecho**, [#123](https://github.com/hummingxbi-source/InariMEX/pull/123) |
| 3 | Recordar lo que se atrasa en el panel (NT-19, RN-20) | `c/recordar-atrasos` | D-156 | `20261227230000` | `90` | **Hecho**, [#124](https://github.com/hummingxbi-source/InariMEX/pull/124) |
| 4 | Ensayo con 50,000 perfiles (RNF-13) | `c/ensayo-de-busqueda` | D-157 | Ninguna, salvo que salga un índice | — | **Hecho**, [#125](https://github.com/hummingxbi-source/InariMEX/pull/125) |
| 5 | Correo de invitación a postularse (NT-08, RF-62) | `c/aviso-de-invitacion` | D-158 | `20261228100000` | `91` | **Hecho**, [#126](https://github.com/hummingxbi-source/InariMEX/pull/126) |
| 6 | Resumen diario de vacantes para ti (NT-07, RN-09) | `c/resumen-de-vacantes` | D-159 | `20261228110000` | `92` | **Hecho**, [#127](https://github.com/hummingxbi-source/InariMEX/pull/127) |
| 7 | La prueba gratis está por terminar (NT-13, RN-08) | `c/fin-de-la-prueba` | D-160 | `20261228120000` | `93` | **Hecho**, [#128](https://github.com/hummingxbi-source/InariMEX/pull/128) |
| 8 | Páginas públicas de empleos por sector y zona (RF-94) | `c/empleos-publicos` | D-161 | Ninguna | — | **Hecho**, [#129](https://github.com/hummingxbi-source/InariMEX/pull/129) |
| 9 | Preguntas frecuentes (RF-94) | `c/preguntas-frecuentes` | D-162 | Ninguna | — | **Hecho**, [#130](https://github.com/hummingxbi-source/InariMEX/pull/130) |
| 10 | Medir la respuesta del servidor (RNF-12) | `c/ensayo-de-respuesta` | D-163 | Ninguna | — | **Hecho**, [#131](https://github.com/hummingxbi-source/InariMEX/pull/131) |
| 11 | Respaldo de los archivos (RNF-22) | `c/respaldo-de-archivos` | D-164 | Ninguna | — | **Hecho**, [#132](https://github.com/hummingxbi-source/InariMEX/pull/132) |
| 12 | Revisión de seguridad antes de lanzar (RNF-30) | `c/revision-de-seguridad` | D-165 | `20261228130000` | `94` | **Hecho**, [#133](https://github.com/hummingxbi-source/InariMEX/pull/133) |
| 13 | Cuánto guardamos cada dato (RNF-40, RNF-41) | `c/plazos-de-datos` | D-166 | `20261228140000` | `95` | **Hecho**, [#134](https://github.com/hummingxbi-source/InariMEX/pull/134) |
| 14 | Accesibilidad en todas las pantallas (RNF-06) | `c/accesibilidad-completa` | D-167 | Ninguna | — | **Hecho**, [#135](https://github.com/hummingxbi-source/InariMEX/pull/135) |
| 15 | Ensayo de carga (RNF-21) | `c/ensayo-de-carga` | D-168 | Ninguna | — | **Hecho**, [#136](https://github.com/hummingxbi-source/InariMEX/pull/136) |
| 16 | Dependencias y llaves al día (RNF-37) | `c/dependencias-al-dia` | D-169 | Ninguna | — | **Hecho**, [#137](https://github.com/hummingxbi-source/InariMEX/pull/137) |
| 17 | Límite de peticiones por persona (RNF-34) | `c/limite-por-persona` | D-170 | Ninguna | — | **Hecho**, [#138](https://github.com/hummingxbi-source/InariMEX/pull/138) |
| 18 | Sesión de administrador más corta (V7.1) | `c/sesion-de-administrador` | D-171 | Ninguna | — | **Hecho**, [#139](https://github.com/hummingxbi-source/InariMEX/pull/139) |
| 19 | Comprobar un ambiente publicado (RNF-30, RNF-35) | `c/comprobar-ambiente` | D-172 | Ninguna | — | **Hecho**, [#140](https://github.com/hummingxbi-source/InariMEX/pull/140) |
| 20 | Intentos fallidos de entrar (V16.3, RNF-53) | `c/intentos-de-entrar` | D-173 | `20261228150000` | `96` | **Hecho**, [#141](https://github.com/hummingxbi-source/InariMEX/pull/141) |
| 21 | Tareas programadas que dejan de correr (RNF-20, RNF-53) | `c/tareas-que-se-detienen` | D-174 | `20261228160000` | `97` | **Hecho**, [#144](https://github.com/hummingxbi-source/InariMEX/pull/144) |
| 22 | Ajustes de Supabase en cada ambiente (V4.3, V6) | `c/ajustes-de-supabase` | D-175 | `20261228170000` | `98` | **Hecho**, [#145](https://github.com/hummingxbi-source/InariMEX/pull/145) |
| 23 | Que el límite de acceso sea por persona y no de toda la app (RNF-21) | `c/conexion-de-la-persona` | D-176 | Ninguna | — | **Hecho**, [#146](https://github.com/hummingxbi-source/InariMEX/pull/146) |
| 24 | Dependencias que Dependabot dejó en rojo (RNF-37) | `c/dependencias-menores` | D-177 | Ninguna | — | **Hecho**, [#147](https://github.com/hummingxbi-source/InariMEX/pull/147) |
| 25 | No aceptar contraseñas filtradas (RNF-32, V6.2) | `c/contrasenas-filtradas` | D-178 | Ninguna | — | **Hecho**, [#165](https://github.com/hummingxbi-source/InariMEX/pull/165) |
| 26 | Cambiar los ajustes desde el panel (RF-55, RF-80) | `c/ajustes-del-panel` | D-179 | `20261229090000` | `99` | **Hecho**, [#166](https://github.com/hummingxbi-source/InariMEX/pull/166) |
| 27 | Comprobar que el dominio pueda mandar correos (sección 6) | `c/comprobar-correo` | D-196 | Ninguna | — | **Hecho**, [#167](https://github.com/hummingxbi-source/InariMEX/pull/167) |

Cada rama sale de la anterior; la primera, de `c/evidencia-en-reportes`. PR abiertos antes de este plan: #118 a #121 (D-150 a D-153), en cadena sobre `main`.

## 2. Por qué estos

- **Headhunting va primero:** es obligatorio (RF-71). La empresa ya puede pedirlo en `/empresa/headhunting` y contestar una terna, pero en el panel nadie ve la solicitud y no llega ningún aviso.
- **Atrasos:** el correo de pendientes avisa una vez, cuando algo llega. Si nadie lo atiende, no se vuelve a avisar, y a la empresa se le prometió respuesta en 1 día hábil.
- **Ensayo:** RNF-13 pide una búsqueda de menos de 800 ms con 50,000 perfiles, y no se ha medido.

Los módulos 5 a 8 (elegidos el 27 de diciembre):

- **Correo de invitación:** lo pidió Emmanuel (D-139). Una invitación vence a los 14 días y hoy la persona solo la ve si abre la app.
- **Resumen de vacantes:** en "Vacantes cerca de ti" ya decimos "te aviso por correo en cuanto salga una que te quede", y no hay nada que lo mande.
- **Fin de la prueba:** la prueba termina sin avisarle a la empresa.
- **Páginas públicas:** son obligatorias (RF-94) y los buscadores tardan semanas en registrarlas. Conviene que existan antes del 11 de febrero.

Los módulos 9 a 12 (elegidos el 27 de diciembre):

- **Preguntas frecuentes:** es obligatoria (RF-94), no existe, y quien duda en el registro no tiene dónde preguntar mientras falte el correo de contacto (P-10).
- **Respuesta del servidor:** RNF-12 pide un tope y nadie lo ha medido. Mejor encontrar lo lento antes de la prueba de carga.
- **Archivos:** el respaldo de Supabase no los incluye. Está escrito en `operacion.md` como pendiente.
- **Revisión de seguridad:** RNF-30 pide una lista firmada antes de lanzar.

Los módulos 13 a 16 (elegidos el 28 de diciembre):

- **Plazos de los datos:** la revisión de seguridad (D-165) pide una tabla con cada dato y cuánto se guarda. El abogado también la necesita para el Aviso de privacidad (P-09).
- **Accesibilidad:** RNF-06 aplica a toda la app y solo se revisan las pantallas de C.
- **Carga:** RNF-21 es obligatoria antes de lanzar. Conviene tener la herramienta lista para el día que exista staging.
- **Dependencias:** hoy solo se revisan cuando alguien abre un PR. Una falla publicada después no avisa a nadie.

Los módulos 17 a 20 (elegidos el 28 de diciembre, de lo que sigue en 🔶 en la revisión de seguridad):

- **Límite por persona:** completa RNF-34. Va en la entrada del Worker, que es de C, sin tocar rutas ni tablas de B.
- **Sesión de administrador:** un administrador ve los datos de todos y hoy su sesión dura 30 días, como la de cualquiera.
- **Comprobar un ambiente:** la lista de antes de firmar pide revisar varias cosas a mano en staging. Con un comando se repite igual en cada publicación.
- **Intentos fallidos:** si alguien prueba contraseñas de muchas cuentas, hoy nadie se entera.

Los módulos 21 a 24 (elegidos el 28 de diciembre):

- **Tareas que se detienen:** avisamos cuando una tarea falla (D-151), pero si deja de correr nadie se entera: ni correos, ni vencimientos, ni limpieza. Además, quien avisa es otra tarea.
- **Ajustes de Supabase:** la revisión de seguridad pide repetir a mano en producción lo de `supabase/config.jsonc`. A mano se olvida algo.
- **Límite de acceso:** Supabase cuenta las entradas por conexión, y todas las nuestras salen del Worker: 150 cada 5 minutos entre todos. Salió al hacer el módulo 22. El día del lanzamiento sacaría a la gente de su sesión.
- **Dependencias:** los PR de Dependabot llevan semanas en rojo. Conviene ponerlas al día antes de lanzar, no después.

Los módulos 25 a 27 (elegidos el 28 de diciembre):

- **Contraseñas filtradas:** RNF-32 lo pide y la revisión de Supabase cuesta el plan Pro. Se puede hacer desde el Worker, gratis, y queda igual en todos los ambientes.
- **Ajustes desde el panel:** hay 29 números en `config` (días de prueba, límites, metas del piloto) que solo se cambian con SQL. RF-55 pide que Luis los cambie sin programar.
- **Dominio de correo:** SPF, DKIM y DMARC son obligatorios antes de mandar en producción. Sin ellos, los correos se van a spam y nadie puede confirmar su cuenta.

### Lo que no entra, y a quién espera

| Pendiente | Espera a |
|---|---|
| Pasarela, pagos, ingresos en el tablero, facturas en el panel, exportar pagos | Luis (P-08, P-13) |
| Staging, correos reales, video real | Luis (cuentas) |
| Pausa automática por reporte de peligro | Luis (D-039) |
| Correos y beneficios del pre-registro (NT-30, NT-31) | Luis (X-07) |
| Catálogos editables (RF-55) | Acordarlo con A y B |
| Distancia real (RF-108) | Proveedor de mapa y códigos postales |

## 3. Reglas para cada módulo

1. Un módulo a la vez: código, pruebas, prueba en vivo, nota en `DECISIONES.md`, commit local. **Subir y abrir el PR, solo cuando Curiel lo diga.** Nunca a `main`.
2. No se editan pantallas ni tablas de A o B. Lo que haga falta se pide en `DECISIONES.md`, sección 4.
3. Se agregan archivos por ruta (`git add apps/web docs supabase packages e2e`), nunca `git add .`.
4. Las ocho revisiones antes de cada commit, en paralelo: `pnpm -r typecheck`, `pnpm --filter web test`, `pnpm -r --filter '!web' test`, `pnpm capas`, `pnpm exec biome check apps/web packages`, `pnpm exec supabase test db`, `pnpm exec supabase db lint --schema public,privado` y `pnpm build`. Además `pnpm secretos` y `pnpm peso`.
5. Las migraciones se aplican con `pnpm exec supabase migration up`. Sin `db reset` sin permiso.
6. **Al volver a definir una función, parte de su última versión**, no de la primera migración donde sale. Compárala con la que está en la base (`pg_get_functiondef`).
7. Acción nueva en la bitácora: su texto en `features/admin/bitacora.ts`. Correo nuevo: en `correo_outbox_tipo_check` y en `packages/correos/src/avisos.ts`. Tabla o columna ligada a una persona: en la lista de la prueba `64`.
8. La prueba en vivo usa cuentas desechables y borra solo lo que creó. Al final se dice qué no se probó.

## 4. Módulo 1 · Bandeja de headhunting

**Resultado:** un administrador ve cada solicitud, la atiende, la anota y la cierra; la empresa se entera de cada cambio.

Las tablas `headhunting_solicitudes` y `headhunting_ternas` son de B (D-063) y no cambian. Sus 5 estados se conservan porque la pantalla de la empresa los usa. Lo que pide RF-71 y no cabe ahí (responsable, notas, ganada o perdida) va en una tabla nueva de C.

- **Base:** tabla `headhunting_seguimiento` (cambios de estado, resultado, nota interna y mensaje), solo para administradores. Funciones `lista_headhunting`, `ver_headhunting`, `mover_headhunting` y `anotar_headhunting`.
- **Cambios permitidos:**

| De | A |
|---|---|
| Nueva (`recibida`) | En búsqueda, Cancelada (con motivo) |
| En búsqueda | Terna enviada (con al menos una persona), Cerrada |
| Terna enviada | En búsqueda, Cerrada |
| Cerrada o Cancelada | En búsqueda |

- **Responsable:** quien empezó la búsqueda.
- **Avisos:** a los administradores, `headhunting` y `terna_contestada` dentro del correo de pendientes. Al dueño y al encargado de esa sucursal, el correo `headhunting` (NT-18).
- **Pantallas:** `/admin/headhunting` (lista), `/admin/headhunting/:id` (una solicitud) y las dos esperas en "Por revisar".

Pasos:

- [x] Migración, repositorio, servicio, esquemas, correo, bitácora y pantallas escritos
- [x] `pendientes_admin` parte de la versión de `20261227120000` (conserva `respuesta_reporte`)
- [x] pgTAP `88`: permisos por rol, cada cambio permitido y negado, avisos, y que se conserve `respuesta_reporte`
- [x] Pruebas de servicio, rutas y correo
- [x] En vivo, `e2e/plataforma/headhunting.spec.ts`: la empresa pide, el administrador la toma, anota y cierra
- [x] Nota D-154 y commit

**Quedó pendiente de B:** la pantalla de la empresa no guarda solicitudes (falta `organizacion_id`). La prueba en vivo la crea con la sesión de la empresa, sin su pantalla. Cuando B lo corrija, cambiar `e2e/plataforma/headhunting.spec.ts` para que llene el formulario.

## 5. Módulo 2 · Terna de headhunting

**Resultado:** el administrador arma la terna desde la solicitud, la manda, y ve qué contestó la empresa.

- **Agregar a una persona:** nombre, resumen y, si tiene cuenta en InariMex, su correo, para ligarla. Toma el primer lugar libre de los 3. Ligarla importa: al borrar su cuenta, la base ya la quita de la terna.
- **Permiso de la persona:** casilla obligatoria, "Esta persona está de acuerdo en que la presentemos". Sin eso no se guarda.
- **Cuándo se edita:** solo en búsqueda. Una terna ya enviada no cambia; se regresa a búsqueda para presentar a otras personas.
- **Base:** `poner_en_terna` y `quitar_de_terna`, con bitácora (sin nombres).
- **Pantalla:** dentro de `/admin/headhunting/:id`. El botón principal pasa a ser "Mandar la terna". La empresa la ve donde ya la ve hoy.
- **Fuera:** calificación y propuesta de cita (RF-72): la tabla y la pantalla de la empresa son de B, y se le piden.

Pasos:

- [x] Migración y pgTAP `89`
- [x] Repositorio, servicio, esquema y pantalla, con sus pruebas
- [x] En vivo: se manda la terna, la empresa dice "Me interesa" y regresa a "Por revisar"
- [x] Pedido a Juan Pablo en `DECISIONES.md`, nota D-155 y commit

## 6. Módulo 3 · Recordar lo que se atrasa

**Resultado:** si algo del panel lleva más de 1 día hábil sin atenderse, los administradores reciben un recordatorio al día.

- **Qué cuenta:** todo lo de `pendientes_admin()`, desde que se avisó (`avisos_admin.avisado_en`). Al construirlo se decidió incluir también los reportes y la lista 69-B: olvidarlos es peor que recordarlos de más.
- **Día hábil:** de lunes a viernes, hora del centro de México. Los días festivos no se descuentan, y se dice como límite.
- **Correo:** uno al día como máximo, de lunes a viernes por la mañana, con lo que lleva más tiempo arriba. Respeta la preferencia "administracion".
- **Dónde corre:** en la tarea de administradores que ya existe; sin otro horario en `wrangler.jsonc` si se puede evitar.
- **Pantalla:** "Por revisar" marca lo atrasado con texto, no solo con color.

Pasos:

- [x] Ver cómo guarda `avisos_admin` cuándo llegó cada cosa y decidir la fecha de cada pendiente
- [x] Migración y pgTAP `90` (viernes por la tarde, fin de semana, ya recordado, apagado)
- [x] Correo, tarea y pantalla, con sus pruebas
- [x] En vivo: la tarea deja un solo correo en la cola
- [x] Nota D-156 y commit

## 7. Módulo 4 · Ensayo con 50,000 perfiles

**Resultado:** un número medido contra RNF-13 y un comando para repetirlo.

- **Cómo:** `scripts/ensayo-de-busqueda.mjs` crea 50,000 perfiles inventados **dentro de una transacción que se deshace**, mide `buscar_talento` con varios filtros y da el percentil 95. Solo corre contra Supabase local.
- **Si pasa de 800 ms:** se busca la causa. Un índice en una tabla de A o B se propone y se les pide; no se agrega sin su visto bueno.
- **Límite:** una computadora no es producción. Sirve para encontrar consultas lentas, no para prometer tiempos. La prueba con 2,000 personas a la vez (RNF-21) espera a staging.

Pasos:

- [x] Guion y su nota en `docs/operacion.md`
- [x] Medir, anotar el resultado y corregir o pedir lo que haga falta
- [x] Comprobar que la base local quedó igual
- [x] Nota D-157 y commit

**Resultado:** buscar por palabra no cumple (hasta 6.1 s). Se pidió el arreglo a A y B, ya medido (66 ms).

## 8. Módulo 5 · Correo de invitación a postularse

**Resultado:** cuando una empresa invita a alguien, le llega un correo y un aviso en la campana, y puede apagar esos correos sin perder los de sus postulaciones.

- **De quién es:** la tabla `invitaciones` es de B y no cambia. El aviso sale de un disparador de C, igual que en `invitaciones_equipo`. Las pantallas de A y B no se tocan.
- **Categoría nueva, `vacantes`:** el candidato pasa a tener dos preguntas en `/avisos/preferencias`: sus postulaciones y las vacantes para él. El módulo 6 usa la misma.
- **Campana:** la invitación siempre aparece; el correo respeta lo que eligió.
- **Al contestar o borrarse la invitación:** el correo que no ha salido se cancela.
- **No se dice** el contacto del candidato ni que "ya tiene el trabajo".

Pasos:

- [x] Migración y pgTAP `91` (aviso, apagado, cancelado, categorías por rol, baja de un clic solo de esa categoría)
- [x] Correo, preferencias con dos categorías y sus pruebas
- [x] En vivo: la empresa invita y el candidato lo ve en la campana y en la cola de correos
- [x] Contestar el pedido de Emmanuel, nota D-158 y commit

## 9. Módulo 6 · Resumen diario de vacantes para ti

**Resultado:** a las 8:00 (centro de México), cada candidato recibe un solo correo con hasta 5 vacantes nuevas que coinciden con él. Si no hay ninguna, no se manda nada.

- **Cuáles:** publicadas desde su último resumen, de su sector, visibles para candidatos y con la coincidencia mínima de "Vacantes para ti" (40 %, D-131). Sin las que ya se postuló o a las que ya lo invitaron. Primero las que más coinciden.
- **Distancia:** RN-09 habla de radio de traslado. Todavía no hay distancia real (RF-108), así que cuenta el municipio, que ya va dentro de la coincidencia. Se dice como límite.
- **Con muchas personas:** se procesa por partes, para no pasar del tiempo máximo de una consulta. Se mide con miles de perfiles dentro de una transacción que se deshace.
- **Dónde corre:** en la tarea diaria de vacantes que ya existe (7:00); el correo queda programado para las 8:00.
- **Fuera:** "avisos inmediatos" de RN-09. Se agrega si alguien lo pide.

Pasos:

- [x] Migración y pgTAP `92` (una vez al día, tope de 5, apagado, suspendido, sin coincidencia, ya postulado)
- [x] Correo, tarea y sus pruebas
- [x] Medir con miles de perfiles
- [x] En vivo: la tarea deja un solo correo en la cola
- [x] Nota D-159 y commit

## 10. Módulo 7 · La prueba gratis está por terminar

**Resultado:** el dueño recibe un correo 3 días antes de que termine su prueba y otro el último día.

- **Qué dice:** la fecha, qué pasa al terminar (**solo lo que la base hace hoy**) y el botón "Ver los planes" a `/empresa/plan` (todavía no se puede pagar).
- **Una vez cada uno**, aunque la tarea corra dos veces o se salte un día.
- **No se manda** si ya tiene plan o si está suspendida.
- **Fuera:** renovación y pago rechazado (NT-14, NT-39): esperan la pasarela.

Pasos:

- [x] Ver qué pasa hoy en la base al terminar la prueba y escribir el correo con eso
- [x] Migración y pgTAP `93`
- [x] Correo, tarea y sus pruebas
- [x] En vivo, nota D-160 y commit

## 11. Módulo 8 · Páginas públicas de empleos

**Resultado:** cualquiera, y los buscadores, pueden abrir `/empleos`, `/empleos/salud` y `/empleos/salud/metepec` sin cuenta y ver las vacantes reales.

- **Datos:** los mismos que "Vacantes cerca de ti" (D-111): sin ids, sin dirección y solo lo que vería un candidato. Mismo límite por conexión.
- **Municipios:** solo los que tienen vacantes. Uno sin vacantes responde 404, para no llenar los buscadores de páginas vacías.
- **Buscadores:** título y descripción por página, dirección única, `/sitemap.xml` y `/robots.txt`. Fuera de producción, `robots.txt` no deja registrar nada.
- **Fuera:** página pública de una vacante (es de A), Preguntas frecuentes, y Contacto (P-10, Luis).

Pasos:

- [x] Servicio, rutas, pantallas y sus pruebas
- [x] Accesibilidad y peso en celular y escritorio
- [x] En vivo sin cuenta, nota D-161 y commit

## 12. Módulo 9 · Preguntas frecuentes

**Resultado:** cualquiera abre `/ayuda` sin cuenta y encuentra respuestas cortas, para quien busca trabajo y para quien contrata.

- **Solo lo que la app hace hoy.** Cada respuesta se comprueba en el código. Nada de precios, facturas ni pagos: esperan a Luis (P-08, P-13).
- **Sin correo de contacto** hasta que exista (P-10).
- **Se llega desde** `/empleos`, "Mi cuenta" y el mapa del sitio. En las pantallas de A y B se deja pedido.

Pasos:

- [x] Pantalla, textos y pruebas
- [x] Accesibilidad y peso, en celular y escritorio
- [x] Nota D-162 y commit

## 13. Módulo 10 · Medir la respuesta del servidor

**Resultado:** `pnpm ensayo:respuesta` dice cuánto tarda cada pantalla y las escrituras principales en la app ya compilada, contra la base local, y falla si algo pasa del tope (p95 de 300 ms al leer y 600 ms al escribir).

- **Datos:** inventados, en la base local, y se borran al terminar.
- **Límite:** una computadora no es producción ni tiene su red. Sirve para encontrar lo lento.
- **Si algo de A o B pasa del tope,** se mide el arreglo y se les pide; no se aplica.

Pasos:

- [x] Guion que crea, mide y borra
- [x] Resultado en `operacion.md`
- [x] Nota D-163 y commit

## 14. Módulo 11 · Respaldo de los archivos

**Resultado:** un guion copia los archivos de Storage, comprueba que la copia sirve y sabe regresarlos. Ensayado en local.

- **Privacidad:** lo que una persona borra también tiene que salir de la copia. Las identificaciones no se copian.
- **Falta decidir** dónde vive la copia en producción y cuánto dura; se deja la propuesta escrita. Necesita las cuentas (Luis).

Pasos:

- [x] Guion de copia, comprobación y regreso
- [x] Ensayo local y pasos en `operacion.md`
- [x] Nota D-164 y commit

## 15. Módulo 12 · Revisión de seguridad antes de lanzar

**Resultado:** una lista con cada punto de OWASP ASVS nivel 2 que nos toca, su comprobación y un espacio para firmar; y una prueba que ataca la app desde fuera.

- **El repositorio es público:** aquí no se describe ningún hueco abierto. Si sale uno, se le dice a Curiel por fuera y se arregla primero.
- **La firma es de Curiel**, no de quien escribe el código.

Pasos:

- [x] Prueba desde fuera: encabezados, cookies, origen, rutas privadas sin cuenta y errores sin detalles
- [x] Lista con su comprobación
- [x] Nota D-165 y commit

## 16. Módulo 13 · Cuánto guardamos cada dato

**Resultado:** una tabla con cada dato personal, para qué se usa, quién lo ve y cuándo se borra. Lo de C que no tenía plazo ya lo tiene, y se borra solo.

- **Una prueba** falla si alguien crea una tabla o un almacén de archivos y no lo anota.
- **Lo de A y B** que no tenga plazo se pide en `DECISIONES.md`.
- Los plazos los confirma el abogado (P-09): se guardan en `config` para cambiarlos sin programar.

Pasos:

- [x] Migración y pgTAP 95
- [x] Conectarla a la limpieza diaria
- [x] `docs/DATOS-PERSONALES.md` y su prueba
- [x] Nota D-166 y commit

## 17. Módulo 14 · Accesibilidad en todas las pantallas

**Resultado:** cada pantalla de la app se revisa en celular y escritorio. Se corrige lo de C; lo de A y B se les pide.

- La prueba lee las rutas de la app: una pantalla nueva entra sola, y si no se puede abrir hay que decir por qué.

Pasos:

- [x] Preparar los datos para abrir todas las pantallas
- [x] Corregir lo de C y anotar lo de A y B
- [x] Nota D-167 y commit

## 18. Módulo 15 · Ensayo de carga

**Resultado:** un guion simula a mucha gente navegando y postulándose a la vez, y dice hasta dónde aguanta. Listo para correrse en staging con 2,000 personas y 200 postulaciones por minuto.

- En local solo se mide con poca gente: es para probar el guion y encontrar errores, no para prometer capacidad.
- Nunca corre contra producción.

Pasos:

- [x] Guion y corrida local
- [x] Pasos en `operacion.md`
- [x] Nota D-168 y commit

## 19. Módulo 16 · Dependencias y llaves al día

**Resultado:** cada semana se revisan las dependencias aunque nadie abra un PR, y hay plazos escritos para corregirlas y para cambiar las llaves.

Pasos:

- [x] Revisión semanal en GitHub
- [x] Plazos en `operacion.md`
- [x] Nota D-169 y commit

## 20. Módulo 17 · Límite de peticiones por persona

**Resultado:** ninguna cuenta puede saturar la app, tampoco con mensajes o búsquedas (RNF-34).

- En `workers/app.ts`, antes de atender: por persona con sesión, 600 lecturas y 60 envíos por minuto. Nadie llega a eso usando la app.
- Se suma a los límites que ya hay. Sin sesión siguen los límites por conexión.
- Contesta 429 con un mensaje claro. Lo que manda otro sitio no cuenta como envío: ya se rechaza.
- El ensayo de carga comparte cuentas: ajustarlo para que ninguna pase del límite.

Pasos:

- [x] Límite, sus pruebas y prueba en vivo
- [x] Ensayos de carga y de respuesta siguen corriendo
- [x] Nota D-170 y commit

## 21. Módulo 18 · Sesión de administrador más corta

**Resultado:** la sesión de un administrador dura máximo 12 horas y se cierra si no la usa. La de los demás no cambia.

- Sin guardar nada nuevo: la cookie ya dice cuándo empezó y cuándo vence su permiso de 1 hora. Si lleva más de 30 minutos vencido, nadie la estaba usando. Se cierra entre 30 y 90 minutos después del último uso.
- Los plazos los propone C; Curiel los aprueba al fusionar.

Pasos:

- [x] Regla en `sesion.ts`, sus pruebas y prueba en vivo
- [x] Actualizar la revisión de seguridad
- [x] Nota D-171 y commit

## 22. Módulo 19 · Comprobar un ambiente publicado

**Resultado:** `pnpm comprobar:ambiente <dirección>` dice en segundos si una publicación quedó bien.

- Revisa: ambiente correcto, HTTPS y HSTS, encabezados de seguridad, que lo privado mande a entrar, que `/dev/ui` y el simulador de video no existan, y que las llaves de prueba de Turnstile no estén puestas.
- Solo lee: no entra, no escribe y no necesita llaves. Por eso también sirve en producción.
- Al probarlo salió que `pnpm deploy` subía la configuración local con el nombre de producción. Lo cambia `pnpm publicar`, que elige el ambiente, revisa antes de subir y comprueba al final.

Pasos:

- [x] Guion y corrida local, con un ambiente bien y otro mal
- [x] Pasos en `operacion.md`
- [x] Nota D-172 y commit

## 23. Módulo 20 · Intentos fallidos de entrar

**Resultado:** `/admin/salud` dice cuántos intentos de entrar fallaron, y si hay muchos en una hora llega un correo.

- Solo se cuentan, por hora y tipo. No se guarda correo, dirección ni persona.
- El aviso usa el correo de fallas que ya existe (D-151).

Pasos:

- [x] Migración, pgTAP y conteo en el servicio de acceso
- [x] Pantalla y aviso
- [x] Nota D-173 y commit

## 24. Módulo 21 · Tareas programadas que dejan de correr

**Resultado:** si una tarea deja de terminar bien, se ve en `/admin/salud` y llega un correo. Si se detienen todas, lo dice una dirección que puede vigilar un servicio de fuera.

- Cada tarea anota cuándo terminó bien y tiene su propia tolerancia: 15 minutos los correos, 25 horas las diarias, 8 días la semanal.
- `/api/salud/completa` contesta 503 si la base no responde o los correos se detuvieron. `/api/salud` sigue igual.

Pasos:

- [x] Migración, pgTAP y anotar cada tarea
- [x] Pantalla, correo y `/api/salud/completa`
- [x] Nota D-174 y commit

## 25. Módulo 22 · Ajustes de Supabase en cada ambiente

**Resultado:** GraphQL queda apagado en todos lados, y un comando dice qué ajustes de producción no son como los del repositorio.

- Solo lee. Usa un token de quien lo corre, por variable de entorno, y no lo guarda ni lo enseña.

Pasos:

- [x] Quitar GraphQL, con su pgTAP
- [x] Comando y prueba contra un servidor simulado
- [x] Pasos en `operacion.md`, nota D-175 y commit

## 26. Módulo 23 · Que el límite de acceso sea por persona

**Resultado:** Supabase Auth recibe la conexión de cada persona y le cuenta a ella sus intentos, no al Worker.

- Va en `server/nucleo`: nadie cambia sus llamadas. Pide una llave secreta nueva (`sb_secret_…`) y prender el ajuste en Supabase.
- El cliente que lleva esa llave no deja leer tablas.

Pasos:

- [x] Mandar la conexión en las llamadas a Supabase Auth
- [x] Comprobar contra Supabase local que el límite se separa
- [x] Revisarlo en `comprobar:supabase`, nota D-176 y commit

## 27. Módulo 24 · Dependencias que Dependabot dejó en rojo

**Resultado:** las menores quedan al día y las mayores, decididas: se suben o se dice por qué no todavía.

Pasos:

- [x] Subir las menores y corregir lo que rompan
- [x] Decidir cada mayor (React Router 8, TypeScript 7, plugin de Cloudflare 2)
- [x] Serie completa en navegador, nota D-177 y commit

## 28. Módulo 25 · No aceptar contraseñas filtradas

**Resultado:** al crear la cuenta, restablecer o cambiar la contraseña, no se acepta una que ya apareció en un robo de datos.

- Se pregunta a Have I Been Pwned con 5 letras de la huella. Nunca sale la contraseña ni de quién es.
- Si el servicio no contesta en 2 segundos, se acepta: nadie se queda sin entrar por eso.

Pasos:

- [x] Revisión en `server/nucleo` y en los tres lugares
- [x] Prueba en vivo
- [x] Nota D-178 y commit

## 29. Módulo 26 · Cambiar los ajustes desde el panel

**Resultado:** `/admin/ajustes` enseña cada número con su explicación y deja cambiarlo dentro de un rango. Queda en la bitácora.

- El rango lo revisa la base, no solo la pantalla.
- No entran los plazos de borrado de datos (esperan al abogado, P-09), los avisos de seguridad ni los números que algún texto de Juan Pablo repite.

Pasos:

- [x] Migración y pgTAP
- [x] Pantalla, bitácora y prueba en navegador
- [x] Nota D-179 y commit

## 30. Módulo 27 · Comprobar que el dominio pueda mandar correos

**Resultado:** `pnpm comprobar:correo <dominio>` dice si SPF, DKIM y DMARC están bien puestos.

Pasos:

- [x] Comando y prueba con dominios reales y simulados
- [x] Pasos en `operacion.md`, nota D-196 y commit

## 31. Lo que sigue

- [x] Subir las ramas de los módulos 1 a 4 y abrir sus PR
- [x] Subir las ramas de los módulos 5 a 8 y abrir sus PR
- [x] Subir las ramas de los módulos 9 a 12 y abrir sus PR
- [x] Subir las ramas de los módulos 13 a 16 y abrir sus PR
- [x] Subir las ramas de los módulos 17 a 20 y abrir sus PR
- [x] Subir las ramas de los módulos 21 a 24 y abrir sus PR
- [x] Subir las ramas de los módulos 25 a 27 y abrir sus PR
- [ ] Con el visto bueno de Juan Pablo: que `/empresa/headhunting` guarde solicitudes (sin eso, los módulos 1 y 2 no reciben nada)
- [ ] Con el visto bueno de Emmanuel y Juan Pablo: `texto_busqueda` (D-157)
- [ ] Elegir los módulos siguientes y anotarlos aquí antes de empezar.
