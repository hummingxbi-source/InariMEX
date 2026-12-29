# Qué datos guardamos y hasta cuándo

**Parte C** · Curiel · 28 de diciembre de 2026 (D-166) · RNF-40, RNF-41, RN-16 y RN-26

Para el equipo y para el abogado que revise el Aviso de privacidad (P-09). Cuenta lo que hace la app hoy, no lo que ya aprobó un abogado.

**Si agregas una tabla o un almacén de archivos,** anótalo aquí en el mismo PR. Una prueba (`apps/web/server/dominios/plataforma/servicios/datos-personales.test.ts`) falla si falta. Si la tabla está ligada a una persona, revisa también la prueba `64` y la descarga de datos (D-121).

## 1. Los plazos

La limpieza corre todos los días a las 3:00 del centro de México. Los plazos con clave se cambian en la tabla `config` sin programar; `0` apaga esa parte.

| Qué se borra | Cuándo | Clave en `config` |
|---|---|---|
| Una cuenta que nunca confirmó su correo | 30 días | `limpieza.dias_sin_confirmar` |
| El registro de accesos de Supabase Auth | 90 días, o en la siguiente limpieza si la cuenta ya no existe | `limpieza.dias_registro_de_accesos` |
| Los avisos de la campana | 180 días | `limpieza.dias_avisos` |
| Las sesiones sin usar | 1 año | `limpieza.dias_sesion_sin_usar` |
| Los dispositivos conocidos sin usar | 1 año | |
| Los correos ya enviados | 30 días | |
| Las direcciones que rebotan | 1 año | |
| Los errores de la app y la velocidad de las pantallas | 30 y 28 días | |
| El video de postulación | 90 días después de cerrar la vacante (RN-16) | `limpieza.dias_video` |
| Las fotos de un reporte | 90 días después de cerrarlo | `limpieza.dias_evidencia` |
| La identificación (INE) | Al terminar la revisión; 30 días si nunca se mandó | `limpieza.dias_ine_sin_enviar` |
| Una empresa cerrada, con sus postulaciones y las cuentas de sus dueños | 90 días, salvo que tenga un caso abierto o facturas | `limpieza.dias_empresa_cerrada` |
| Los pre-registros que no abrieron cuenta | 11 de febrero de 2028 (RN-26) | |

## 2. Candidatos

**Al borrar su cuenta se va todo lo de esta sección en ese momento.** El video se borra en la siguiente limpieza.

| Dato | Dónde | Quién lo ve |
|---|---|---|
| Correo y contraseña cifrada | Supabase Auth | La persona y un administrador; el correo, también las empresas según RN-29 |
| Nombre y rol | `perfiles` | La persona, un administrador y las empresas a las que se postuló |
| CV: puesto, municipio, sueldo, experiencia, estudios y cursos | `candidatos`, `experiencias`, `formaciones`, `certificaciones` | Las empresas a las que se postuló y, si está visible, las que buscan en la base de talentos |
| Celular | `candidato_contacto` | Según RN-29 |
| Código postal y colonia | `candidato_ubicacion` | Solo la persona |
| Foto | Almacén `fotos-candidatos` | Igual que el CV |
| Postulaciones, sus respuestas y sus cambios | `postulaciones`, `postulacion_eventos` | La persona y la empresa |
| Video | `videos` y Cloudflare Stream | La persona y la empresa a la que se postuló |
| Entrevistas | `entrevistas`, `entrevista_pausas`, `entrevista_recordatorios` | La persona y la empresa |
| Mensajes | `mensajes` | La persona y la empresa |
| Lo que la empresa anota | `notas_internas`, `postulacion_descartes` | Solo la empresa. El candidato puede pedirlas |
| Invitaciones y personas guardadas | `invitaciones`, `listas_guardadas` | La empresa; la invitación, también el candidato |
| Quién abrió su CV | `vistas_perfil` | La empresa que lo abrió. La persona solo ve cuántas empresas fueron |
| Vacantes que vio o guardó | `vacante_vistas`, `vacantes_guardadas` | La empresa solo ve cuántas personas la vieron |
| Hasta cuándo se le avisó de vacantes | `resumen_vacantes` | Nadie |
| Lo que compró para descargar: la copia de su CV con su foto, cuánto pagó y cuándo | `cv_versiones`, `cv_compras` | La persona y un administrador. Nunca una empresa |
| A qué empresas les ocultó su CV | `candidato_empresas_ocultas` | Solo la persona. Ninguna empresa se entera |
| Cuándo le preguntamos si sigue buscando y si contestó | `candidato_sigue_buscando` | Solo la persona |
| Lo que contestó en la encuesta después de su entrevista | `encuestas_entrevista` | La persona. Un administrador ve cuántas respuestas hay por empresa, sin nombres; lo grave le llega como reporte. La empresa nunca |

## 3. Empresas

**Se borra con la empresa,** 90 días después de pedir el cierre. Quien deja el equipo pierde su lugar al momento.

| Dato | Dónde | Quién lo ve |
|---|---|---|
| Nombre, sector, sucursales y domicilio | `organizaciones`, `sucursales` | Los candidatos que ven sus vacantes |
| Logo | Almacén `logos-empresas` | Los candidatos que ven sus vacantes |
| RFC, razón social y constancia | `organizacion_rfc`, almacén `constancias-fiscales` | El dueño y un administrador. La constancia de una persona física se borra al terminar la revisión |
| Identificación de quien registra | Almacén `identificaciones` | Un administrador, mientras revisa |
| Personas del equipo | `miembros`, `miembro_sucursales` | Su equipo y un administrador |
| Correos invitados al equipo | `invitaciones_equipo` | El equipo. **Sin plazo, ver sección 6** |
| Solicitudes para entrar a una empresa | `solicitudes_acceso` | El dueño y un administrador |
| Resultado de las revisiones y pausas | `verificaciones`, `seguridad_eventos`, `cambios_por_revisar` | La empresa y un administrador |
| Vacantes | `vacantes`, `preguntas_descarte`, `vacante_seguimiento` | Públicas; las respuestas esperadas, solo la empresa |
| Plan | `organizacion_plan`, `prueba_avisos` | La empresa y un administrador |
| Facturas | `solicitudes_factura`, almacén `facturas` | El dueño y un administrador. **Sin plazo, ver sección 6** |
| Headhunting | `headhunting_solicitudes`, `headhunting_seguimiento`, `headhunting_ternas` | La empresa y un administrador; el seguimiento, solo un administrador |

## 4. Toda la app

| Dato | Dónde | Quién lo ve | Cuándo se borra |
|---|---|---|---|
| Aceptación del aviso y los términos | `consentimientos` | La persona | Con la cuenta |
| Avisos y preferencias | `avisos`, `preferencias_aviso` | La persona | 180 días; las preferencias, con la cuenta |
| Dispositivos y sesiones | `dispositivos`, Supabase Auth | La persona | 1 año sin usarse, o con la cuenta |
| Cada entrada, con correo y hora | Supabase Auth (`audit_log_entries`) | Quien entra al panel de Supabase | 90 días |
| Lo que escribe en su CV y todavía no guarda | Solo en su celular o computadora, no en la base (D-192) | Quien use ese dispositivo con su sesión abierta | Al guardar, al salir o a los 7 días |
| Correos por enviar y enviados | `correo_outbox` | Nadie desde la app | 30 días, o con la cuenta |
| Direcciones que rebotan, sin poder leerlas | `correos_bloqueados` | Nadie | 1 año, o con la cuenta |
| Códigos para entrar | `codigos_de_acceso` | Nadie | 1 hora |
| Pre-registros de la landing | `preregistros_importados` | Un administrador | Con la cuenta, o el 11 de febrero de 2028 |
| Reportes | `reportes`, `reporte_respuestas`, `reporte_correcciones`, almacén `evidencias` | Un administrador. A la empresa nunca se le dice quién reportó | Con la empresa. Si quien reportó borra su cuenta, se quita su nombre |
| Bitácora: quién hizo qué, sin nombres ni correos | `auditoria` | Un administrador | No se borra (RF-83) |
| RFC e historial de una empresa borrada | `empresas_cerradas` | Un administrador | **Sin plazo, ver sección 6** |

## 5. Sin datos personales

`avisos_admin`, `config`, `errores_app`, `intentos_fallidos`, `lista_69b_estado`, `medidas_web`, `planes`, `reporte_motivos`.

`lista_69b` guarda los RFC que publica el SAT. Es información pública y se actualiza cada semana.

## 6. Falta decidir

- [ ] **Abogado (P-09):** confirmar los plazos de la sección 1
- [ ] **Abogado o contador:** cuánto se guardan las facturas. Mientras una empresa tenga alguna, no se borra nada de ella
- [ ] **Abogado:** cuánto se guarda el historial de una empresa borrada (`empresas_cerradas`)
- [ ] **Juan Pablo:** borrar las invitaciones al equipo ya vencidas. Guardan el correo de alguien que quizá nunca abrió cuenta
- [ ] **Juan Pablo:** cuánto tiempo ve la empresa el CV después de cerrar la vacante. `SEGURIDAD-EMPRESAS.md` propone 90 días

## 7. Fuera de la app

| Dónde | Qué queda | Cuánto |
|---|---|---|
| Respaldo de Supabase | Toda la base | 7 días con el plan Pro (RNF-22) |
| Copia de los archivos | Fotos, logos, constancias, facturas y evidencias; nunca identificaciones | Lo borrado sale en la primera copia después de 7 días (D-164) |
| Registros de Cloudflare | Errores, sin datos personales (RNF-38) | Lo que marque el plan contratado |
| Resend y Cloudflare Stream | Los correos enviados y los videos | Por confirmar al abrir las cuentas (Luis) |
