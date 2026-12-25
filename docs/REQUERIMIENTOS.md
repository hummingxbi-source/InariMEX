# InariMex · Documento de requerimientos v1.0

**Producto:** InariMex, plataforma de reclutamiento (PWA) para Ciudad de México y Estado de México.
**Cliente:** Luis Antonio Pichardo Rodríguez.
**Desarrollo:** HummingX BI.
**Lanzamiento público:** jueves 11 de febrero de 2027.
**Fecha del documento:** 27 de noviembre de 2026.
**Estado:** borrador para revisión interna y con el cliente. Lo marcado como **PENDIENTE** necesita decisión de Luis antes de construirse.

---

## 0. Cómo leer este documento

- **RN** = regla de negocio. **RF** = requerimiento funcional. **RNF** = requerimiento no funcional. **NT** = aviso por correo (notificación).
- Prioridad por requerimiento:
  - **M** (Must): sale el 11 de febrero o no hay lanzamiento.
  - **S** (Should): se construye si el calendario lo permite; si no, sale en v1.1 (marzo 2027) sin bloquear el lanzamiento.
  - **C** (Could): idea registrada para después.
- Cada RF tiene criterios de aceptación (CA). Un RF está terminado cuando cumple todos sus CA, tiene pruebas y pasó revisión de código.
- Este documento sustituye a la demo de Talentiamex como fuente de verdad. La identidad visual y lo que la landing ya promete (inarimex.com) son parte del alcance.

### 0.1 Cambios respecto a la demo de Talentiamex

| Tema | Demo | Ahora |
|---|---|---|
| Nombre y marca | Talentiamex, sin paleta | InariMex, paleta, logo y zorro mensajero de la landing |
| Canal de avisos | WhatsApp (RN-06 a RN-09, RF-25 a RF-28) | **Correo electrónico** + centro de avisos dentro de la app. WhatsApp queda fuera de v1 |
| Contacto empresa → candidato | Botón "contactar por WhatsApp" (RF-20) | Invitación a postularse y mensajes dentro de la plataforma, con aviso por correo. El teléfono del candidato no se expone |
| Pasos del CV | Datos, Qué buscas, Experiencia, Estudios, Habilidades | Datos, Experiencia, Formación, Puesto, Diseño (como en la landing) |
| Plantillas | Clásica, Moderna, Compacta | Clásico, Moderno, Compacto |
| PDF | jspdf + html2canvas (imagen dentro de un PDF) | PDF vectorial generado en servidor: texto seleccionable, legible por ATS y ligero |
| Postulación | 1 clic + preguntas de descarte | 1 clic + preguntas de descarte + **video de respuesta de hasta 1 minuto** |
| Coincidencia | No existía | Porcentaje de coincidencia con explicación (sector, distancia, turno, sueldo, filtros) |
| Agenda | No existía | Agendar entrevista desde la bandeja, con invitación por correo y archivo de calendario |
| Planes | Básico / Pro / Empresa con precios de prueba | Planes configurables; nombres en la landing: **InariMex Plus** e **InariMex Pro**. Precios PENDIENTES |
| Persistencia | localStorage | Supabase (Postgres) con seguridad por renglón |
| Pagos | Simulados | Reales (pasarela por decidir; recomendada Openpay), con webhooks |

---

## 1. Visión y alcance

### 1.1 Problema
Candidatos y empresas de sectores de alta rotación usan herramientas sueltas: el CV en un archivo, las vacantes en una bolsa de trabajo y el seguimiento en mensajes que no se contestan. Las empresas reciben postulaciones que no cumplen lo mínimo y los candidatos no saben en qué va su proceso.

### 1.2 Propuesta
Una sola plataforma donde:
- El candidato arma un CV profesional por pasos y gratis, recibe vacantes de su sector y zona, se postula en un clic con su CV y un video corto, y ve el estado de cada postulación.
- La empresa publica vacantes con preguntas de descarte, recibe postulantes ordenados por coincidencia, ve su video, agenda entrevistas y, con membresía, busca en toda la base de talentos.
- Para puestos difíciles, InariMex ofrece headhunting que atiende Luis directamente.

### 1.3 Alcance inicial
- **Sectores:** Salud, Restaurantes, Escuelas. El catálogo de sectores es editable para sumar más sin programar (RF-55).
- **Zona:** Ciudad de México (16 alcaldías) y Estado de México (125 municipios).
- **Idioma:** español de México, trato de "tú", moneda MXN, celular a 10 dígitos.
- **Plataforma:** PWA instalable (iPhone, Android, escritorio). No hay app nativa ni publicación en tiendas.

### 1.4 Metas
| Meta | Valor | Cuándo |
|---|---|---|
| Piloto mínimo (requerimiento del cliente) | 3 empresas activas y 50 candidatos registrados | 3 meses después del lanzamiento |
| Capacidad técnica de diseño | 50,000 candidatos, 2,000 empresas, 2,000 usuarios simultáneos sin cambiar arquitectura | Desde el lanzamiento |
| Conversión del pre-registro | Medir qué porcentaje de pre-registrados activa su cuenta en 14 días | 25 de febrero de 2027 |

### 1.5 Fuera de alcance de v1
WhatsApp, SMS, app nativa, facturación CFDI automática (ver RN-14 y PENDIENTE P-07), multiempresa por usuario, integración con IMSS o validación de cédula contra SEP, IA generativa para redactar CV, videollamadas dentro de la plataforma, otros estados del país.

---

## 2. Actores y roles

| Rol | Quién es | Cómo entra |
|---|---|---|
| Visitante | Cualquier persona sin cuenta | Ve vacantes públicas y páginas informativas |
| Candidato (InariTalent) | Persona que busca empleo, mayor de 18 años | Registro propio |
| Empresa: dueño de cuenta | Quien registra la empresa y paga | Registro propio |
| Empresa: reclutador | Persona invitada por el dueño (S, v1.1 si no alcanza) | Invitación por correo |
| Administrador | Luis (también atiende el headhunting) y personal autorizado | Lo crea otro administrador; requiere segundo factor |
| Soporte técnico | HummingX | Acceso a infraestructura y **cuenta de administrador en la app** (decidido 27 nov 2026), con segundo factor y todas sus acciones en la bitácora |

**Decisiones del 27 nov 2026:** no hay rol de consultor de headhunting (lo atiende Luis como administrador); HummingX tiene cuenta de administrador; solo mayores de 18; segundo factor obligatorio para administradores.

Una persona tiene un solo rol por cuenta. Si alguien quiere ser candidato y también reclutar, usa dos correos distintos.

---

## 3. Reglas de negocio

| ID | Regla |
|---|---|
| **RN-01** | Armar el CV, postularse y recibir avisos es **gratis** para el candidato. Descargar el CV en PDF tiene costo. |
| **RN-02** | Precio de descarga de CV: **$49 MXN** con IVA incluido. Un pago da derecho a descargar esa versión del CV (contenido + diseño) las veces que quiera durante 30 días. Si edita el CV, la nueva versión requiere otro pago. **PENDIENTE P-01:** confirmar si la primera descarga es gratis (la landing habla de "CV extra"). |
| **RN-03** | 3 diseños fijos de CV: Clásico, Moderno y Compacto. Todos caben en hoja A4 o carta; si el contenido excede 2 páginas se avisa al candidato. |
| **RN-04** | La foto es opcional en el CV y en el perfil. Si no hay foto, se muestran las iniciales. |
| **RN-05** | El CV cumple doble función: documento PDF y perfil visible para empresas. El candidato decide si su perfil aparece en la base de talentos (visible por defecto: **PENDIENTE P-02**). Aunque lo oculte, las empresas a las que se postula sí ven su perfil. |
| **RN-06** | Datos de contacto (correo y celular) del candidato **nunca** se muestran en la base de talentos. La empresa los ve solo cuando el candidato se postula a una de sus vacantes o acepta su invitación. |
| **RN-07** | Cada vacante está activa **30 días** desde su publicación. Se puede renovar por otros 30 días mientras la suscripción esté activa. Al vencer pasa a "Vencida" y deja de recibir postulaciones. |
| **RN-08** | Avisos de vencimiento a la empresa: 5, 3 y 0 días antes de que venza la vacante, y al vencer la suscripción o la prueba (ver sección 6). Todos por correo y en el centro de avisos. |
| **RN-09** | Aviso al candidato cuando se publica una vacante que coincide con su sector y está dentro de su radio de traslado. Máximo **un correo al día** con todas las vacantes nuevas (resumen). El candidato puede pedir avisos inmediatos o apagarlos. |
| **RN-10** | Empresas pagan suscripción mensual. Para publicar vacantes se necesita suscripción activa o prueba activa. Los planes, sus precios y límites se configuran en el panel de administración. |
| **RN-11** | Prueba gratis sin tarjeta: **14 días** del plan **PENDIENTE P-03** (sugerido: Plus). Una prueba por empresa (se identifica por correo, celular y nombre comercial normalizado). |
| **RN-12** | Beneficios de lanzamiento (ya publicados en la landing): empresas pre-registradas 1 a 30 reciben **1 mes de InariMex Pro**; 31 a 50 reciben **20 días de InariMex Plus**; los primeros **100 candidatos** pre-registrados reciben **1 descarga de CV sin costo**. El orden lo define el número de pre-registro. Se activa si abren su cuenta en los primeros 14 días desde el 11 de febrero de 2027; las empresas, al publicar su primera vacante. No se acumula con la prueba de 14 días. |
| **RN-13** | Taxonomía: cada vacante y cada candidato tienen **un sector**; habilidades y certificaciones son etiquetas del catálogo de ese sector. El color de cada sector es fijo en el sistema de diseño. |
| **RN-14** | Postulación en 1 clic solo con CV completo (todos los pasos obligatorios llenos). Si falta algo, el botón lleva a completar exactamente el paso faltante y regresa a la vacante. |
| **RN-15** | Preguntas de descarte: hasta 5 por vacante, de Sí/No, cada una con respuesta esperada. Quien no cumple **no se rechaza automáticamente**: queda marcado "No cumple" y la empresa decide. Un filtro "Solo quienes cumplen" está activo por defecto en la bandeja. |
| **RN-16** | Video de postulación: la empresa puede pedirlo por vacante (opcional) con una pregunta. Duración máxima **60 segundos**. El candidato puede repetirlo antes de enviar. Se conserva 90 días después de cerrar la vacante y luego se borra. Confirmado por Luis el 15 de diciembre (cierra P-04). |
| **RN-17** | Una persona solo puede tener una postulación activa a la misma vacante. Si la retira, puede volver a postularse 2 días después (Luis, 15 dic, D-130). Puede retirar su postulación mientras no esté en "Contratado". |
| **RN-18** | Estados de la postulación: Enviada → Vista → En revisión → Entrevista → Contratado, o Descartado en cualquier punto. El candidato ve un nombre amable de cada estado. "Descartado" se le muestra como "La empresa siguió con otros perfiles". |
| **RN-19** | No discriminación (LFT art. 133 y Ley Federal para Prevenir y Eliminar la Discriminación): las vacantes no pueden pedir edad, sexo, estado civil, embarazo, apariencia, religión ni condiciones de salud no relacionadas con el puesto. El formulario no tiene esos campos y el texto libre pasa por un filtro de palabras que manda la vacante a revisión. |
| **RN-20** | Moderación: la **primera vacante** de cada empresa nueva pasa por revisión de un administrador (meta: menos de 4 horas hábiles). Las siguientes se publican al instante, salvo que el filtro de RN-19 o un reporte las marque. **Cambio por aprobar con Luis (D-038):** ninguna empresa publica hasta estar verificada; ver [`SEGURIDAD-EMPRESAS.md`](SEGURIDAD-EMPRESAS.md). |
| **RN-21** | Base de talentos: según el plan, la empresa ve un número limitado de perfiles completos al mes o todos. Lo que cambia entre planes se configura (RF-55). Luis pidió que el plan mayor tenga una experiencia de exploración continua tipo feed. |
| **RN-22** | Headhunting es un servicio aparte, cotizado por Luis. En v1 la plataforma recibe la solicitud, la asigna y presenta la terna; el cobro del headhunting se hace fuera de la plataforma. **PENDIENTE P-05.** |
| **RN-23** | Facturación: v1 **no emite CFDI** automáticamente. Las empresas que pidan factura la solicitan desde su cuenta (RF-47) y Luis la emite por fuera. **PENDIENTE P-07:** las empresas suelen necesitar CFDI para deducir; recomendamos integrar un servicio de facturación en v1.1. |
| **RN-24** | Precios siempre con IVA incluido y en MXN. **PENDIENTE P-06:** validar con el contador de Luis el tratamiento fiscal. |
| **RN-25** | Edad mínima para registrarse: 18 años (se confirma con una casilla al registrarse). |
| **RN-26** | Cuentas inactivas: si un pre-registrado no activa su cuenta en 12 meses tras el lanzamiento, se borran sus datos (lo dice el Aviso de privacidad de la landing). Un candidato puede borrar su cuenta y sus datos en cualquier momento. |

---

## 4. Requerimientos funcionales

### Módulo A · Cuentas y acceso

**RF-01 Registro de candidato (M).** Nombre, correo, celular (10 dígitos), contraseña, municipio o alcaldía, aceptación de Aviso de privacidad y Términos, y casilla de mayoría de edad.
- CA: el correo se verifica con un enlace **antes de poder entrar** (decidido el 8 dic 2026, D-006 en `docs/DECISIONES.md`). Celular y municipio se piden en el paso 1 del CV (D-005).
- CA: si el correo o celular ya existe se muestra "Ya tienes cuenta, inicia sesión" sin revelar datos de otra persona.
- CA: Turnstile (anti-bots de Cloudflare) protege el formulario.
- CA: si el correo coincide con un pre-registro de candidato, la cuenta hereda su número de pre-registro y su beneficio (RN-12).

**RF-02 Registro de empresa (M).** Nombre comercial, sector principal, nombre de quien registra, puesto, celular, correo, contraseña, municipio o alcaldía. **RFC y razón social obligatorios** (pedido por Luis el 15 dic 2026, D-038); se capturan en el primer ingreso, no en `/registro`. Verificación completa en [`SEGURIDAD-EMPRESAS.md`](SEGURIDAD-EMPRESAS.md).
- CA: mismas reglas de verificación y anti-bots que RF-01.
- CA: el pre-registro de empresa se reconoce por correo y aplica el beneficio de lanzamiento.

**RF-03 Inicio de sesión (M).** Correo y contraseña, o enlace mágico por correo. Botón "Continuar con Google" (S).
- CA: 5 intentos fallidos en 15 minutos bloquean temporalmente esa cuenta desde esa conexión.
- CA: la sesión dura 30 días en dispositivo propio ("Recordarme") y se renueva sola.

**RF-04 Recuperar contraseña (M).** Enlace por correo de un solo uso, válido 60 minutos.

**RF-05 Acceso de administrador (M).** Misma pantalla de inicio de sesión; el rol lo asigna otro administrador. Segundo factor obligatorio (app autenticadora).

**RF-06 Mi cuenta (M).** Cambiar correo (con verificación), contraseña, celular, preferencias de avisos, descargar mis datos (S), borrar mi cuenta (M, por ley).

> **Cambió (D-045, 16 dic 2026):** RF-07 sube a **M** y se amplía con organizaciones y sucursales en RF-103 y RF-104, [`EMPRESA-SUCURSALES-Y-TALENTO.md`](EMPRESA-SUCURSALES-Y-TALENTO.md).

**RF-07 Invitar reclutadores (S).** El dueño de la cuenta invita por correo; el reclutador ve y gestiona vacantes pero no pagos. Límite de usuarios según plan.

### Módulo B · Perfil y CV del candidato (diseñado para celular)

**RF-10 Asistente de CV en 5 pasos (M).** Cada paso es una pantalla con encabezado del paso, campos mínimos y un solo botón principal ("Guardar y seguir"). Se guarda solo al salir de cada campo.
1. **Datos:** nombre, foto opcional, municipio o alcaldía, código postal y colonia opcionales (RF-108, D-132), celular y correo (ya prellenados), sector, puesto deseado.
2. **Experiencia:** puestos anteriores (puesto, empresa, fechas, actividades) o casilla "Aún no tengo experiencia".
3. **Formación:** último grado de estudios, escuela, cursos y certificaciones sugeridas por sector (Salud: cédula profesional, cursos de primeros auxilios, RPBI; Restaurantes: manejo higiénico de alimentos; Escuelas: título, certificaciones docentes).
4. **Puesto:** sueldo esperado (rango), turno (matutino, vespertino, nocturno, mixto, fines de semana), disponibilidad (inmediata, 15 días, 1 mes), tiempo máximo de traslado (15, 30, 45, 60 min), habilidades (chips del sector y libres), idiomas, resumen personal (máx. 400 caracteres con ejemplo sugerido por puesto). Opcional, lo propio del sector: guardias, áreas, niveles, materias (D-134).
5. **Diseño:** elegir Clásico, Moderno o Compacto con vista previa A4 al instante.
- CA: barra de avance con porcentaje ("80% de tu perfil").
- CA: funciona en pantalla de 360 px de ancho sin desplazamiento horizontal.
- CA: si pierde conexión, lo escrito no se pierde y se sincroniza al volver (borrador local).

**RF-11 Foto (M).** Subir desde galería o cámara, recortar en círculo, comprimir en el dispositivo a máx. 600×600 px WebP. Máx. 8 MB de origen. Se puede quitar.

**RF-12 Vista previa del CV (M).** Vista A4 real del diseño elegido, con marca de agua "Vista previa · InariMex" en la versión no pagada. No se puede descargar ni imprimir sin pagar (la vista es HTML, no un PDF).

**RF-13 Pagar y descargar el PDF (M).** Botón "Descargar PDF · $49". Pago con la pasarela elegida (tarjeta, efectivo en tiendas, SPEI). Al confirmarse el pago, el servidor genera el PDF vectorial y lo guarda.
- CA: el PDF tiene texto seleccionable, metadatos (título, autor) y pesa menos de 400 KB sin foto.
- CA: con OXXO o SPEI el candidato ve "Tu pago está en proceso" y recibe correo cuando el PDF esté listo.
- CA: el pago y la descarga quedan en "Mis compras" con su comprobante.
- CA: si el pago se confirma dos veces (webhook repetido), no se cobra ni se genera doble.

**RF-14 Visibilidad del perfil (M).** Interruptor "Que las empresas me encuentren". Al apagarlo desaparece de la base de talentos en menos de 1 minuto.

**RF-15 Enlace para compartir (S).** Enlace público de solo lectura al CV (sin contacto), que el candidato puede desactivar.

### Módulo C · Vacantes (empresa)

**RF-20 Publicar vacante (M).** Formulario guiado en 4 pasos con vista previa de cómo la verá el candidato:
1. **Puesto:** título, sector, área o especialidad, número de plazas, descripción (con plantilla sugerida por puesto).
2. **Condiciones:** sueldo (rango obligatorio, mensual), turno, días y horario, tipo de contrato (planta, temporal, por proyecto, honorarios, prácticas), prestaciones (chips: de ley, superiores a la ley, vales, comedor, uniforme, transporte…), ubicación (dirección o solo alcaldía/municipio visible).
3. **Requisitos y filtros:** escolaridad mínima, experiencia mínima, habilidades y certificaciones (chips del sector), hasta 5 preguntas de descarte Sí/No con respuesta esperada, video opcional con su pregunta.
4. **Revisar y publicar.**
- CA: no existen campos de edad, sexo, estado civil ni apariencia (RN-19).
- CA: se puede guardar como borrador.
- CA: si la empresa no tiene suscripción ni prueba activa, el último paso lleva a elegir plan sin perder la vacante.

**RF-21 Vigencia con semáforo (M).** Cada vacante muestra días restantes: verde (más de 5), amarillo (1 a 5), rojo (vencida). Botón "Renovar 30 días".

**RF-22 Ciclo de vida (M).** Borrador → En revisión (solo primera vacante) → Publicada → Pausada → Cerrada / Vencida. Se puede editar publicada (los cambios de sueldo o requisitos se avisan a postulantes activos (S)), pausar, reactivar, duplicar y cerrar indicando si se cubrió dentro de InariMex (dato para métricas).

**RF-23 Página pública de vacante (M).** URL legible (`/empleos/enfermera-general-metepec-abc123`), visible sin cuenta, con datos estructurados `JobPosting` para que aparezca en buscadores. Botón "Postularme" lleva a registro o inicio de sesión y regresa a la vacante.

**RF-24 Límites por plan (M).** El número de vacantes publicadas al mismo tiempo depende del plan. Al llegar al límite se ofrece pausar otra o subir de plan.

### Módulo D · Búsqueda y postulación (candidato)

**RF-30 Vacantes para ti (M).** Lista ordenada por coincidencia (RF-34), con sector, empresa, zona, distancia aproximada, sueldo, turno y etiqueta "Nueva". Desplazamiento infinito con esqueletos de carga. Se muestran las de 40 % o más; el resto, detrás de "Ver otras vacantes" (Luis, 15 dic, D-131).

**RF-31 Buscar y filtrar (M).** Por palabra clave, sector, alcaldía o municipio, distancia (5, 10, 20, 40 km), turno, rango de sueldo, tipo de contrato y "publicadas esta semana". Los filtros quedan en la URL para poder compartir la búsqueda.

**RF-32 Detalle de vacante con "Por qué va contigo" (M).** Bloque que explica la coincidencia: sector, distancia, turno, sueldo, requisitos que cumples y que no. Además, todo lo que publicó la empresa: sucursal con su domicilio, jornada, lo propio del sector y los avisos de honorarios y de cuenta general (D-135).

**RF-33 Postularme en un clic (M).** Si el CV está completo: responde preguntas de descarte (si hay), graba video (si la vacante lo pide), confirma y envía. Si no hay preguntas ni video, es literalmente un botón.
- CA: el candidato ve un resumen de lo que la empresa recibirá antes de enviar.
- CA: al enviar, la postulación aparece en "Mis postulaciones" y la empresa recibe el aviso (NT-10).

**RF-34 Cálculo de coincidencia (M).** Porcentaje 0 a 100, calculado en la base de datos, con pesos configurables por administrador. Propuesta inicial:

| Factor | Peso | Cómo se mide |
|---|---|---|
| Sector igual | Obligatorio | Si no coincide, no aparece en "Para ti" |
| Distancia vs. tiempo de traslado | 25 | Distancia entre centroides de alcaldía/municipio (o coordenadas si dio dirección); 100% dentro del radio, baja lineal hasta 0 al doble |
| Turno | 20 | Igual = 100, "mixto" = 50 |
| Sueldo | 20 | Lo esperado es igual o menor al mínimo del rango = 100; si lo supera, baja según la diferencia, hasta 0 con 50 % más (D-133) |
| Habilidades y certificaciones | 20 | Proporción de requeridas que tiene |
| Experiencia | 10 | Años en puestos del mismo sector vs. mínimo pedido |
| Escolaridad | 5 | Cumple o no |

Las preguntas de descarte no cambian el porcentaje; se muestran aparte como "Cumple" o "No cumple".

**RF-35 Grabar video de respuesta (M).** Grabación en el navegador (cámara frontal), cuenta regresiva de 60 s, repetir, ver antes de enviar. Si el navegador no permite grabar, opción de subir un video de la galería (máx. 60 s, se recorta o se rechaza). Subida directa a Cloudflare Stream con reintentos si se corta la red.
- CA: funciona en Safari de iPhone (iOS 16.4+) y Chrome de Android de los últimos 3 años.
- CA: el video solo lo ven la empresa de esa vacante y los administradores, con enlaces firmados que caducan.

**RF-36 Mis postulaciones (M).** Lista y línea de tiempo por postulación con los estados de RN-18, fecha de cada cambio, entrevista agendada y botón para retirar.

**RF-37 Guardar vacantes (S).** Corazón para guardar y lista "Guardadas".

### Módulo E · Gestión de postulantes (empresa)

**RF-40 Bandeja por vacante (M).** Tabla (escritorio) o lista (celular) con: iniciales/foto, nombre, resumen de experiencia, distancia, chip "Video 0:52", porcentaje de coincidencia, insignia "Cumple" (verde) o "No cumple" (rojo) y acción principal. Pestañas por estado con contador: Nuevos, En revisión, Entrevista, Contratados, Descartados. Filtro "Solo quienes cumplen" activo por defecto.

**RF-41 Ver postulante (M).** Panel lateral con CV completo, respuestas de descarte, video, contacto (RN-06) y notas internas del equipo.

**RF-42 Mover en el embudo (M).** Cambiar estado individualmente o varios a la vez. El candidato recibe aviso solo en cambios relevantes (NT-04).

**RF-43 Agendar entrevista (M).** Elegir fecha, hora, duración, modalidad (presencial con dirección, llamada o videollamada con enlace externo) y nota. El candidato recibe correo con archivo `.ics` y botones "Confirmo" / "Necesito otro horario".
- CA: la entrevista aparece en ambas cuentas y en el centro de avisos.
- CA: recordatorio automático 24 h antes a ambos (NT-06).

**RF-44 Mensajes por postulación (S).** Hilo de texto entre empresa y candidato dentro de cada postulación, con aviso por correo si el otro no está conectado. Sin archivos adjuntos en v1. Sustituye el contacto por WhatsApp de la demo.

**RF-45 Base de talentos (M).** Búsqueda por palabras clave (sin importar acentos ni mayúsculas), sector, zona, distancia, turno, experiencia, escolaridad, disponibilidad y habilidades. Resultados: los que cumplen todo primero; a los demás se les marca qué les falta. Acciones: ver perfil (cuenta contra el límite del plan), guardar en lista, **invitar a postularse** a una vacante (el candidato recibe correo y decide).
- CA: nunca muestra correo ni celular (RN-06).
- CA: la vista de un mismo perfil en el mismo mes cuenta una sola vez.

> **Propuesta (D-048, 16 dic 2026):** RF-105 sustituye a RF-46, [`EMPRESA-SUCURSALES-Y-TALENTO.md`](EMPRESA-SUCURSALES-Y-TALENTO.md), sección 3.

**RF-46 Exploración continua (S, pedido de Luis).** En el plan mayor, vista de tarjetas de perfil a pantalla completa que se recorren deslizando, con "Guardar", "Invitar" y "Siguiente". Respeta las mismas reglas de privacidad.

**RF-47 Datos de facturación (M).** La empresa captura RFC, razón social, régimen, código postal y uso de CFDI; cada pago genera una solicitud de factura que ve el administrador (RN-23).

### Módulo F · Suscripciones y pagos

**RF-50 Planes (M).** Página comparativa con los planes activos del catálogo. Atributos configurables por plan: precio mensual, vacantes activas simultáneas, perfiles de la base de talentos por mes (número o ilimitado), exploración continua sí/no, usuarios reclutadores, vacantes destacadas. **PENDIENTE P-08:** precios y límites definitivos de Luis.

**RF-51 Prueba gratis de 14 días sin tarjeta (M).** Se activa con un botón. Al terminar, la cuenta pasa a "Sin plan": las vacantes se pausan, la bandeja sigue visible en solo lectura 30 días.

**RF-52 Cobro recurrente (M).** Suscripción mensual con la pasarela de pago (tarjeta). Pago con OXXO o SPEI como pago de un mes sin renovación automática (S). Cambio de plan: subir aplica de inmediato con cobro proporcional; bajar aplica al siguiente periodo.

**RF-53 Webhooks y estados (M).** El servidor recibe las notificaciones de la pasarela de pago, verifica la firma, guarda el evento crudo y actualiza el estado de la suscripción de forma idempotente. Estados: prueba, activa, pago pendiente (5 días de gracia con reintentos), vencida, cancelada. *(Antes 3 días de gracia; cambiado el 16 dic, D-056, por aprobar con Luis.)*

**RF-54 Historial de pagos (M).** Empresa y candidato ven sus pagos con comprobante descargable (no fiscal).

**RF-55 Catálogos configurables (M).** El administrador edita sin programar: sectores (nombre, color, ícono), puestos sugeridos por sector, habilidades y certificaciones por sector, prestaciones, planes y sus límites, precio del CV, pesos de coincidencia, palabras del filtro de RN-19, textos de correos.

**RF-56 Cupones (S).** Códigos de descuento por porcentaje o meses gratis, con fecha de caducidad y límite de usos. Sirven para promociones de Luis y para aplicar RN-12.

### Módulo G · Avisos por correo y centro de avisos

**RF-60 Motor de avisos (M).** Todo aviso se registra en una cola (outbox) dentro de la base de datos y un proceso lo envía. Reintentos con espera creciente, registro de entrega, rebote y queja. Un correo que rebota de forma permanente desactiva los envíos a esa dirección y se le pide al usuario actualizarla.

**RF-61 Centro de avisos en la app (M).** Campana con contador y lista; cada aviso de correo también aparece aquí.

**RF-62 Preferencias (M).** El usuario apaga por categoría (vacantes para ti, estado de postulaciones, novedades). Los avisos de seguridad, pagos y vencimientos no se pueden apagar. Todos los correos no esenciales llevan enlace de baja de un clic.

**RF-63 Notificaciones push de la PWA (S, v1.1).** En Android y escritorio, y en iPhone solo cuando la app está agregada a la pantalla de inicio (iOS 16.4 o posterior). Siempre como complemento del correo, nunca como único canal.

El catálogo completo de avisos está en la sección 6.

### Módulo H · Headhunting

**RF-70 Solicitud de headhunting (M).** Formulario para empresas: puesto, sector, número de plazas, urgencia (esta semana, 2 semanas, 1 mes), rango de sueldo, requisitos clave, por qué es difícil de cubrir, contacto preferido.

**RF-71 Bandeja del administrador (M).** Lista de solicitudes con estado (Nueva, Asignada, Búsqueda, Entrevistas, Terna enviada, Cerrada ganada, Cerrada perdida), responsable (Luis por defecto) y notas.

**RF-72 Presentar terna (S).** Luis arma la terna con 3 perfiles (de la base o externos cargados a mano), calificación y propuesta de cita; la empresa la ve en su cuenta como en la landing y confirma citas.

### Módulo I · Administración

**RF-80 Tablero (M).** Medidores hacia las metas del piloto (empresas activas vs. 3, candidatos vs. 50, luego metas editables), registros por día, vacantes activas por sector, postulaciones, ingresos del mes (CV y suscripciones), conversión prueba → pago, activación del pre-registro.

**RF-81 Gestión de usuarios (M).** Buscar, ver, suspender, reactivar y borrar candidatos y empresas, con motivo obligatorio. Toda acción queda en bitácora.

**RF-82 Moderación (M).** Cola de vacantes en revisión (RN-20), reportes de usuarios ("Reportar vacante" en cada vacante y "Reportar perfil"), y acciones: aprobar, pedir cambios con mensaje, rechazar.

**RF-83 Bitácora de auditoría (M).** Quién hizo qué y cuándo en acciones de administrador, cambios de plan, pagos, cambios de estado de postulación y borrados. No se puede editar.

**RF-84 Importar pre-registros (M).** Una vez, antes del lanzamiento: pasar los registros de Cloudflare D1 a la base nueva con su número de orden, y enviar el correo de apertura el 11 de febrero (NT-30).

**RF-85 Exportar (S).** CSV de candidatos, empresas, vacantes y pagos para Luis, con registro de quién exportó.

### Módulo J · PWA y sitio público

**RF-90 Instalable (M).** Manifiesto con nombre "InariMex", íconos (192, 512, maskable), color de tema navy, pantalla de inicio, `display: standalone`, accesos directos ("Vacantes para ti", "Mis postulaciones" / "Publicar vacante").
- CA: Lighthouse marca la app como instalable.
- CA: en iPhone, al abrirse desde la pantalla de inicio no muestra barra del navegador y respeta el área segura (muesca e indicador de inicio).

**RF-91 Invitación a instalar (M).** En Android y escritorio, botón propio "Instalar InariMex". En iPhone, hoja con los pasos (Compartir → Agregar a inicio) con ilustración del zorro. Se ofrece después de un logro (terminar CV, publicar vacante), no al entrar, y se puede descartar.

**RF-92 Funciona con mala señal (M).** Pantalla base y última información vista disponibles sin conexión; aviso "Sin conexión, lo que hagas se guardará"; borradores del CV y de la vacante se guardan en el dispositivo.

**RF-93 Actualizaciones (M).** Cuando hay versión nueva: aviso "Hay una versión nueva · Actualizar" sin cerrar sesión ni perder borradores.

**RF-94 Páginas públicas (M).** Inicio (la landing sigue en `inarimex.com` y enlaza a la app en `app.inarimex.com`), vacantes públicas, páginas por sector y zona ("Empleos de enfermería en Metepec"), Aviso de privacidad, Términos, Preguntas frecuentes, Contacto. Mapa del sitio y metadatos para buscadores.

---

## 5. Requerimientos no funcionales

### 5.1 Experiencia y diseño
| ID | Requerimiento |
|---|---|
| RNF-01 | **Interfaz guiada** (petición del cliente): cada pantalla tiene un encabezado que dice dónde estás y qué sigue, y **un solo botón principal** con verbo claro ("Guardar y seguir", "Publicar vacante", "Postularme"). |
| RNF-02 | **Celular primero** para todo lo del candidato: se diseña a 390 px y se prueba en 360 px. Lo de la empresa se diseña para escritorio (1440 px) y funciona completo en celular. |
| RNF-03 | Identidad de la landing (sección 9): paleta navy, naranja y cielo; tipografía DM Sans; fondos papel (nunca blanco puro); el zorro como guía con mensajes cortos, sin abusar. |
| RNF-04 | Lista de cosas a evitar heredada de la landing: gradientes duros, íconos genéricos de librería (se dibuja un set propio), sombras, tres tarjetas en fila, emojis, efectos de vidrio, guiones largos en textos, tipografías Inter/Geist/Space Grotesk, franjas de color a la izquierda, testimonios falsos, bento grids, viñetas con palomita, orbes, neón, morado con negro. |
| RNF-05 | Lenguaje claro, cercano, sin tecnicismos, español de México, trato de "tú". Errores que dicen qué hacer ("Te faltan 2 dígitos del celular"), nunca códigos. |
| RNF-06 | Accesibilidad **WCAG 2.2 nivel AA**: contraste 4.5:1 en texto, áreas de toque de 44 px, navegación completa con teclado, etiquetas para lector de pantalla, respeta "reducir movimiento". |
| RNF-07 | Movimiento con propósito: respuestas de interfaz entre 120 y 280 ms; esqueletos de carga en vez de spinners; nada se mueve solo si el usuario pidió reducir movimiento. |

### 5.2 Rendimiento (medido en celular de gama media con 4G lenta simulada)
| ID | Requerimiento |
|---|---|
| RNF-10 | LCP menor a 2.5 s, INP menor a 200 ms, CLS menor a 0.1 en el percentil 75 de usuarios reales. |
| RNF-11 | JavaScript inicial por ruta menor a 170 KB comprimido. Módulos pesados (grabación de video, editor de foto, tablero de admin) se cargan solo cuando se usan. |
| RNF-12 | Respuesta de API: p95 menor a 300 ms en lecturas y menor a 600 ms en escrituras, sin contar subida de video. |
| RNF-13 | Búsqueda de base de talentos con 50,000 perfiles: p95 menor a 800 ms. |
| RNF-14 | Generación del PDF del CV: menos de 8 s desde la confirmación del pago. |

### 5.3 Disponibilidad, escala y respaldo
| ID | Requerimiento |
|---|---|
| RNF-20 | Disponibilidad mensual objetivo 99.5% (fuera de ventanas de mantenimiento avisadas). |
| RNF-21 | Prueba de carga antes del lanzamiento: 2,000 usuarios simultáneos navegando y 200 postulaciones por minuto sin errores ni degradación fuera de RNF-12. |
| RNF-22 | Respaldo diario de la base (incluido en Supabase Pro, 7 días). Recomendado contratar recuperación a un punto en el tiempo antes del lanzamiento. RPO objetivo 24 h (1 h con PITR), RTO 4 h. Procedimiento de restauración probado una vez antes del 11 de febrero. |
| RNF-23 | Arquitectura sin estado en servidor: el frontend y la API escalan solos en Cloudflare; el cuello de botella es la base, que se dimensiona con métricas (sección 7.6). |
| RNF-24 | Ruta de migración a AWS documentada (sección 7.7); solo se ejecuta si los costos o el volumen lo justifican (acuerdo del contrato). |

### 5.4 Seguridad
| ID | Requerimiento |
|---|---|
| RNF-30 | Línea base OWASP ASVS nivel 2. Revisión de seguridad interna antes del lanzamiento con lista de verificación firmada. |
| RNF-31 | **Seguridad por renglón (RLS) activada en todas las tablas** de Supabase, con pruebas automáticas que intentan leer datos ajenos con cada rol. La llave de servicio solo vive en el servidor. |
| RNF-32 | Contraseñas: mínimo 10 caracteres, revisión contra contraseñas filtradas (Supabase Pro). Segundo factor obligatorio para administradores. |
| RNF-33 | Archivos (fotos, PDFs, comprobantes) en almacenamiento privado; se entregan con enlaces firmados de vida corta. Videos con enlaces firmados de Stream. |
| RNF-34 | Límite de peticiones por usuario y por conexión en registro, inicio de sesión, postulación, mensajes y búsqueda. Turnstile en formularios públicos. |
| RNF-35 | Encabezados de seguridad: CSP estricta con nonce, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy (cámara y micrófono solo en la ruta de grabación). |
| RNF-36 | Webhooks de pago con verificación de firma, registro del evento y procesamiento idempotente. |
| RNF-37 | Secretos en variables cifradas de Cloudflare y Supabase, nunca en el repositorio. Escaneo de secretos y dependencias en cada PR. |
| RNF-38 | Datos personales fuera de los registros (logs): se enmascaran correo, celular y nombre. |

### 5.5 Privacidad y legal
| ID | Requerimiento |
|---|---|
| RNF-40 | Cumplir la Ley Federal de Protección de Datos Personales en Posesión de los Particulares publicada en el DOF el 20 de marzo de 2025 (la misma base de los textos de la landing): aviso de privacidad visible en el registro, consentimiento registrado con fecha, derechos ARCO desde la cuenta y por correo, plazos de respuesta de la ley. |
| RNF-41 | Videos, fotos y CV son datos personales: se usan solo para el proceso de reclutamiento que el candidato inició y se borran según RN-16 y RN-26. |
| RNF-42 | Aviso de privacidad y Términos de la plataforma revisados por el abogado de Luis antes del 1 de febrero de 2027. Incluyen: rol de InariMex como intermediario, uso del video, reglas para empresas (RN-19), pagos y reembolsos. **PENDIENTE P-09.** |
| RNF-43 | Precios con IVA incluido y comprobante de cada cobro (RN-24). |
| RNF-44 | Datos alojados en la región de Supabase más cercana disponible (recomendado: Estados Unidos este u oeste); se declara la transferencia en el aviso de privacidad. |

### 5.6 Calidad y operación
| ID | Requerimiento |
|---|---|
| RNF-50 | TypeScript estricto en todo el código. Sin `any` salvo justificado. |
| RNF-51 | Pruebas: unitarias de reglas de negocio (coincidencia, vigencias, límites de plan), de base de datos (RLS y funciones), y de punta a punta de los 6 flujos críticos: registro candidato, CV + pago, postulación con video, publicar vacante, mover postulante y agendar, suscripción. Corren en cada PR; las de punta a punta, en cada fusión a `main` (D-109). |
| RNF-52 | Ambientes: local, **staging** (datos de prueba, pagos en modo prueba) y producción. Ningún cambio llega a producción sin pasar por staging. |
| RNF-53 | Monitoreo de errores en frontend y servidor con alertas al canal del equipo; métricas de rendimiento de usuarios reales. |
| RNF-54 | Analítica de producto respetuosa de la privacidad: embudos de registro, CV, postulación, publicación y pago. Sin vender ni compartir datos. |
| RNF-55 | Documentación en el repo: README, guía para correr en local, arquitectura, decisiones (ADR) y manual de operación (restaurar respaldo, rotar llaves, atender incidente). |

---

## 6. Catálogo de avisos por correo

Remitente: `InariMex <avisos@inarimex.com>`. Respuesta a: correo de contacto (PENDIENTE P-10, aún no existe). Todos los correos tienen versión HTML y texto plano, el logo, un solo botón y pie con baja (si aplica).

| ID | Para | Cuándo | Contenido y botón | ¿Se puede apagar? |
|---|---|---|---|---|
| NT-01 | Todos | Registro | Verifica tu correo · "Verificar correo" | No |
| NT-02 | Todos | Recuperar contraseña / enlace mágico | Enlace de un solo uso | No |
| NT-03 | Candidato | Postulación enviada | Resumen de la vacante · "Ver mi postulación" | No |
| NT-04 | Candidato | La empresa vio su CV, lo pasó a entrevista o lo descartó | Estado nuevo en lenguaje amable | Sí |
| NT-05 | Candidato | Entrevista agendada o cambiada | Fecha, lugar, modalidad, `.ics` · "Confirmo" / "Otro horario" | No |
| NT-06 | Ambos | 24 h antes de la entrevista | Recordatorio con `.ics` | No |
| NT-07 | Candidato | Vacantes nuevas que coinciden (RN-09) | Resumen diario 8:00 con hasta 5 vacantes · "Ver vacantes" | Sí |
| NT-08 | Candidato | Invitación de una empresa a postularse | Vacante e invitación · "Ver vacante" | Sí |
| NT-09 | Candidato | Pago de CV confirmado / PDF listo | Comprobante · "Descargar mi CV" | No |
| NT-10 | Empresa | Llega postulante nuevo | Primer postulante del día: inmediato. Siguientes: agrupados cada 2 horas (para no saturar) · "Ver postulantes" | Sí (por frecuencia) |
| NT-11 | Empresa | Vacante vence en 5, 3 y 0 días | Días restantes · "Renovar 30 días" | No |
| NT-12 | Empresa | Primera vacante aprobada / requiere cambios | Resultado de moderación | No |
| NT-13 | Empresa | Prueba termina en 3 días y el último día | Qué pasa al terminar · "Elegir plan" | No |
| NT-14 | Empresa | Suscripción se renueva en 5 días naturales (antes 3; lo pide la Ley Federal de Protección al Consumidor, art. 76 Bis) | Monto y fecha | No |
| NT-15 | Empresa | Pago rechazado / días de gracia | Qué hacer · "Actualizar pago" | No |
| NT-16 | Empresa | Pago confirmado | Comprobante | No |
| NT-17 | Ambos | Mensaje nuevo sin leer después de 15 min (RF-44) | Fragmento · "Responder" | Sí |
| NT-18 | Empresa | Cambio de estado del headhunting / terna lista | Estado · "Ver terna" | No |
| NT-19 | Administrador | Vacante en revisión, reporte, solicitud de headhunting, solicitud de factura | Resumen diario y aviso inmediato para revisión | Configurable |
| NT-20 | Todos | Cambio de correo o contraseña, inicio de sesión desde dispositivo nuevo | Seguridad | No |
| NT-30 | Pre-registrados | 11 de febrero de 2027, 9:00 | "Ya abrimos" + beneficio según su lugar + "Activar mi cuenta" | Una sola vez |
| NT-31 | Pre-registrados sin activar | Día 7 y día 12 del periodo de activación | Recordatorio del beneficio | Sí |

**Entregabilidad (obligatorio antes de enviar en producción):** dominio de envío propio con SPF, DKIM y DMARC configurados en Cloudflare DNS; encabezados `List-Unsubscribe` y baja de un clic en correos no esenciales; calentamiento gradual del dominio desde enero con correos internos y la beta; monitoreo de rebotes y quejas. El envío de autenticación de Supabase se conecta al mismo proveedor (SMTP propio), porque el correo integrado de Supabase es solo para pruebas.

---

## 7. Arquitectura y stack

> **Actualizado el 1 de diciembre de 2026.** La arquitectura aceptada está en [`ARQUITECTURA.md`](ARQUITECTURA.md) v1.0. Esta sección es un resumen; si hay diferencia, manda `ARQUITECTURA.md`.

### 7.1 Principios
1. **Pocos proveedores, todos conocidos por el equipo:** Cloudflare (ya tiene el dominio y la landing) y Supabase (acordado en el contrato).
2. **La base de datos es la que protege los datos** (RLS), no solo el frontend.
3. **Todo lo lento va a una cola** (correos, PDFs, procesamiento de video).
6. **Una sola puerta:** el navegador solo habla con el Worker, nunca directo con la base.
4. **Un solo repositorio, un solo lenguaje (TypeScript)** de punta a punta.
5. **Se puede salir:** Postgres estándar, archivos exportables, sin funciones propietarias difíciles de migrar.

### 7.2 Stack elegido

| Capa | Tecnología | Por qué |
|---|---|---|
| Lenguaje | TypeScript 5 (estricto) | Un lenguaje en front, server y scripts |
| Framework web | **React 19 + React Router v7 (modo framework, SSR)** | Páginas públicas renderizadas en servidor (buscadores, vista previa al compartir), resto como app. Soporte oficial en Cloudflare Workers con su plugin de Vite. El equipo ya usó React + Vite en la demo |
| Hosting de app y API | **Cloudflare Workers** en `app.inarimex.com` | Escala sola, sin servidores, despliegue desde GitHub como la landing |
| Estilos | Tailwind CSS v4 con los tokens de la landing (sección 9) | Rapidez y consistencia |
| Componentes accesibles | Radix UI (primitivos sin estilo) + componentes propios | Accesibilidad resuelta sin imponer un look genérico |
| Íconos | Set propio en SVG dibujado con el lenguaje del logo | La landing prohíbe íconos genéricos |
| Formularios y validación | React Hook Form + **Zod** (los mismos esquemas en cliente y servidor) | Una sola fuente de reglas |
| Datos en cliente | Loaders de React Router + TanStack Query para lo interactivo | Caché, reintentos, actualizaciones optimistas |
| Estado local | Zustand (mínimo: borradores, UI) | Ya lo conocen de la demo |
| PWA | `vite-plugin-pwa` (Workbox): manifiesto, service worker, caché de pantallas, actualización | Estándar y probado |
| Animación | Motion (Framer Motion) para UI; GSAP solo en páginas de marketing | Ligero en la app |
| Base de datos | **Supabase Pro**: Postgres con RLS, extensiones `postgis` (distancias), `pg_trgm` + `unaccent` + búsqueda de texto en español (palabras clave), tabla outbox para correos y tareas lentas | Todo en un lugar, estándar Postgres |
| Autenticación | Supabase Auth (correo + contraseña, enlace mágico, Google opcional, TOTP para admin) | Integrado con RLS |
| Archivos | Supabase Storage, buckets privados (fotos, PDFs, comprobantes) | Enlaces firmados |
| Video | **Cloudflare Stream** con subidas directas desde el navegador (tus) y enlaces firmados | Convierte cualquier formato del celular (incluido el de iPhone), reproduce en todo dispositivo y cobra por minuto, no por tamaño |
| PDF del CV | **Cloudflare Browser Rendering** genera el PDF desde la misma plantilla HTML de la vista previa | Lo que ves es lo que descargas; PDF vectorial |
| Correo | **Resend** + plantillas en React Email | API simple, buen registro de entregas; SES como alternativa si crece mucho |
| Pagos | **Pasarela por decidir; recomendada Openpay** (plan B Stripe): pago único del CV y suscripciones para empresas. Comparativa en `ARQUITECTURA.md`, sección 2.2 | Tarjeta, OXXO y SPEI en México; reintentos automáticos de cobro |
| Anti-bots | Cloudflare Turnstile + reglas de límite de peticiones | Ya se usa en la landing |
| Errores y rendimiento | Sentry (front y Workers) + Workers Logs | Alertas |
| Analítica | PostHog (embudos, sin grabación de sesiones con datos personales) o Cloudflare Web Analytics | **PENDIENTE P-11** según presupuesto |
| Pruebas | Vitest (unitarias), pgTAP (RLS y funciones), Playwright (punta a punta) | |
| Calidad | Biome (formato y lint), TypeScript, Knip (código muerto) | Rápido |
| CI/CD | GitHub Actions: lint, tipos, pruebas, migraciones de Supabase, despliegue a staging en cada merge a `main` y a producción por etiqueta | |
| Gestor de paquetes | pnpm con monorepo (workspaces) | |

### 7.3 Diagrama y regla de acceso

El diagrama vigente está en `ARQUITECTURA.md`, sección 1.

**Regla de acceso:** el navegador solo habla con el Worker. El Worker valida con Zod, revisa permisos con una función única y consulta Supabase con el token del usuario, de modo que RLS también se aplica. La llave de servicio se usa solo en webhooks, tareas programadas y acciones de administrador. La única subida directa desde el navegador es el video a Cloudflare Stream, con una URL de un solo uso.

### 7.4 Dominios y ambientes
| Ambiente | Dirección | Base | Pagos |
|---|---|---|---|
| Local | `localhost:5173` | Supabase local (Docker) | Pasarela en modo prueba |
| Staging | `staging.inarimex.com` (protegido con Cloudflare Access) | Proyecto Supabase "staging" | Pasarela en modo prueba |
| Producción | `app.inarimex.com` (la landing sigue en `inarimex.com`) | Proyecto Supabase "prod" (cuenta compartida con tarjeta de Luis) | Pasarela real |

**Decidido el 1 de diciembre de 2026 (P-12):** la app vive en `app.inarimex.com` y la landing se queda en `inarimex.com`. El 11 de febrero la landing cambia sus botones para llevar a la app.

### 7.5 Modelo de datos (tablas principales)

```
perfiles            (id = auth.users.id, rol, nombre, celular, municipio_id, creado, estado)
candidatos          (perfil_id, sector_id, puesto_deseado, sueldo_min, sueldo_max, turnos[], disponibilidad,
                     traslado_min, resumen, visible, foto_path, completitud, ubicacion geography, busqueda tsvector)
experiencias        (candidato_id, puesto, empresa, inicio, fin, actividades)
formaciones         (candidato_id, grado, escuela, inicio, fin, cedula)
certificaciones     (candidato_id, etiqueta_id, emisor, anio)
candidato_etiquetas (candidato_id, etiqueta_id)          -- habilidades
cv_versiones        (candidato_id, diseño, snapshot jsonb, hash, creado)
cv_compras          (cv_version_id, pago_id, pdf_path, vigente_hasta)

empresas            (id, nombre_comercial, tipo, sector_id, municipio_id, rfc, razon_social, verificada, estado)
empresa_miembros    (empresa_id, perfil_id, rol: dueño|reclutador)
vacantes            (empresa_id, titulo, sector_id, descripcion, sueldo_min, sueldo_max, turno, contrato,
                     prestaciones[], escolaridad_min, experiencia_min, plazas, ubicacion geography,
                     municipio_id, pide_video, pregunta_video, estado, publicada_en, vence_en, slug, busqueda tsvector)
vacante_etiquetas   (vacante_id, etiqueta_id, obligatoria)
preguntas_descarte  (vacante_id, orden, texto, respuesta_esperada)

postulaciones       (vacante_id, candidato_id, estado, coincidencia, cumple_descarte, video_uid,
                     cv_version_id, creada, actualizada)  UNIQUE(vacante_id, candidato_id)
respuestas_descarte (postulacion_id, pregunta_id, respuesta)
postulacion_eventos (postulacion_id, de_estado, a_estado, actor_id, creado)
entrevistas         (postulacion_id, inicia, duracion, modalidad, lugar, enlace, estado_confirmacion)
mensajes            (postulacion_id, autor_id, texto, leido_en)
notas_internas      (postulacion_id, autor_id, texto)
invitaciones        (empresa_id, candidato_id, vacante_id, estado)
vistas_perfil       (empresa_id, candidato_id, mes)       -- cuenta contra el límite del plan
listas_guardadas    (empresa_id, nombre) / lista_items

planes              (id, nombre, precio, vacantes_max, perfiles_mes, exploracion, usuarios_max, activo)
suscripciones       (empresa_id, plan_id, estado, proveedor_id, periodo_inicio, periodo_fin, prueba_hasta)
pagos               (titular_id, concepto: cv|suscripcion, monto, estado, proveedor, proveedor_id, creado)
eventos_pago        (proveedor, evento_id UNIQUE, payload jsonb, procesado)
solicitudes_factura (pago_id, datos_fiscales jsonb, estado)
cupones / cupon_usos

headhunting_solicitudes (empresa_id, puesto, urgencia, sueldo, requisitos, estado, responsable_id)
headhunting_ternas      (solicitud_id, perfil jsonb, calificacion, cita_propuesta)

sectores, puestos_sugeridos, etiquetas (sector_id, tipo: habilidad|certificacion|prestacion), municipios
  (id INEGI, nombre, entidad, centroide geography)
avisos              (destinatario_id, tipo, datos jsonb, leido_en)          -- centro de avisos
correo_outbox       (destinatario, plantilla, datos, estado, intentos, proveedor_id)
preferencias_aviso  (perfil_id, categoria, activo)
preregistros_importados (orden, tipo, correo, beneficio, activado_en)
reportes, auditoria (actor_id, accion, entidad, entidad_id, antes, despues, creado)
config              (clave, valor jsonb)    -- pesos de coincidencia, precio CV, palabras filtradas
```

Notas:
- Coincidencia: función SQL `calcular_coincidencia(candidato, vacante)` usada en "Para ti", en la bandeja y en la base de talentos; se guarda en `postulaciones.coincidencia` al postularse.
- Distancias: centroides de alcaldías y municipios del Marco Geoestadístico de INEGI; si el usuario da dirección, se geocodifica (S).
- Índices: GIST en ubicaciones, GIN en `busqueda` y arreglos, índices compuestos por `estado, sector_id, vence_en`.

### 7.6 Capacidad y costos de infraestructura (estimado mensual, dólares)

| Servicio | Base | Qué la hace crecer | Fuente |
|---|---|---|---|
| Supabase Pro | US$25 + cómputo por proyecto (US$10 de crédito incluido); incluye 100,000 usuarios activos, 8 GB de base, 100 GB de archivos y 250 GB de salida | Tamaño de cómputo si la base se satura | supabase.com/pricing |
| Cloudflare Workers Paid | US$5 | Peticiones por encima de lo incluido | cloudflare.com/plans |
| Cloudflare Stream | US$5 por cada 1,000 minutos guardados + US$1 por cada 1,000 minutos vistos | Videos: 1,000 postulaciones con video de 1 min ≈ US$5 guardados | developers.cloudflare.com/stream/pricing |
| Browser Rendering (PDF) | 10 horas al mes incluidas en Workers Paid, luego US$0.09 por hora | Un PDF tarda segundos: miles de PDFs caben en lo incluido | developers.cloudflare.com/browser-rendering/pricing |
| Resend | Gratis hasta 3,000 correos al mes (100 al día); Pro US$20 por 50,000 | Para producción se necesita Pro desde el día 1 por el límite diario | resend.com/pricing |
| Sentry, PostHog | Planes gratis al inicio | Volumen de eventos | |
| Pasarela de pago | Comisión por transacción (comparativa en `ARQUITECTURA.md`, sección 2.2) | Ventas | Confirmar tarifa con la cuenta de Luis |

Estimado de arranque: **entre US$60 y US$90 al mes** más comisiones de pago, con dos proyectos de Supabase (staging y producción). Según el contrato, estos costos los paga Luis desde el lanzamiento.

### 7.7 Ruta de salida a AWS (si llega a hacer falta)
- Postgres → Amazon RDS / Aurora Postgres con `pg_dump`; las políticas RLS y funciones son Postgres estándar.
- Auth → Cognito o seguir usando Supabase Auth solo como servicio.
- Storage → S3 (el código usa una interfaz `Almacenamiento` propia para no amarrarse).
- Worker → se mantiene en Cloudflare o pasa a Lambda con el adaptador de React Router.
- Como todas las consultas viven en la capa de repositorios, la migración no toca pantallas ni reglas de negocio.
Disparadores para evaluarla: costo mensual de Supabase mayor a lo que costaría en AWS por 3 meses seguidos, o límites de cómputo alcanzados.

### 7.8 Estructura del repositorio

Ver `ARQUITECTURA.md`, sección 5.

---

## 8. Flujos principales

**Candidato nuevo:** correo de lanzamiento o landing → Registrarme → verificar correo → asistente de CV (5 pasos) → "Vacantes para ti" → detalle con "Por qué va contigo" → Postularme (descarte + video) → Mis postulaciones → correo "Te invitaron a entrevista" → Confirmo → Contratado.

**Empresa nueva:** Registrar mi empresa → verificar correo → activar prueba o beneficio de lanzamiento → Publicar vacante (4 pasos) → revisión (primera vez) → correo de aprobación → correos de postulantes → bandeja → ver video → Agendar → Contratado → Cerrar vacante como cubierta.

**Suscripción:** prueba termina → correo 3 días antes → Elegir plan → la pasarela de pago → webhook → plan activo → correo de pago confirmado.

**Headhunting:** empresa llena solicitud → aviso a Luis → búsqueda → terna en la cuenta de la empresa → confirma citas.

---

## 9. Identidad visual (tomada de la landing inarimex.com)

### 9.1 Paleta (variables de `assets/css/base.css` de Landing-InariMex)
| Token | Valor | Uso en la app |
|---|---|---|
| `--navy-900` | `#0F1F3D` | Fondo de pantallas nocturnas (inicio de sesión, cierre) |
| `--navy-deep` | `#152A4F` | Menú lateral |
| `--navy` | `#1C3561` | Texto principal, botón secundario, color de marca |
| `--navy-700` | `#2A4774` | Bordes sobre navy |
| `--navy-2` / `--sky-600` | `#40618E` / `#44699E` | Texto secundario sobre claro, enlaces |
| `--sky-500` | `#6F93C4` | Gráficas, estados informativos |
| `--sky-300` | `#A9C1E2` | Bordes activos |
| `--sky-200` / `--sky-100` | `#CFDDF0` / `#E6EEF8` | Campos, chips, fondos de vista previa |
| `--orange` | `#F3842E` | **Acción principal** (un solo botón por pantalla), acentos del zorro |
| `--orange-700` | `#C9621A` | Texto naranja **grande** sobre claro (3.6:1: no llega a AA en texto normal) |
| `--orange-texto` | `#A95216` | Texto naranja normal sobre claro (4.8:1, AA). Agregado el 7 dic 2026 |
| `--orange-300/200/100` | `#F9B985` / `#FCD3B0` / `#FDEBDB` | Avisos, contadores, insignias |
| `--paper` | `#F6F1E8` | Fondo general de la app |
| `--paper-2` | `#FBF8F2` | Tarjetas y paneles |
| `--ink-soft` / `--ink-muted` | `#3A4B6B` / `#55627C` | Texto de apoyo |
| `--mist` | `#C9D2E1` | Bordes y divisores |

Colores de estado (nuevos, derivados para la app): verde "Cumple" `#2D7756` sobre `#E3F1EA`; rojo "No cumple" `#B3412E` sobre `#F8E4DF`. Sectores: Salud `--sky-600`, Restaurantes `--orange-texto`, Escuelas `#2D7756`.

> **Ajuste del 7 dic 2026 (C):** la prueba automática de contraste de `packages/ui` mostró que `#C9621A` sobre papel (3.6:1) y `#2F7D5B` sobre su fondo (4.3:1) no llegan a 4.5:1 (RNF-06). Se agregó `--orange-texto` y se oscureció apenas el verde. La fuente de verdad de los valores es `packages/ui/src/estilos/tokens.css`.

### 9.2 Tipografía
DM Sans (400, 500, 600) para títulos y texto, como en la landing. Cifras tabulares en contadores y tablas. Escala: 12 / 14 / 16 / 18 / 22 / 28 / 40 / 64.

### 9.3 Formas y fondos
Radio de 8 px en campos y botones, 14 px en tarjetas grandes. Bordes de 1 px `--mist` en vez de sombras. Fondos claros con las curvas de nivel tenues (`topo.svg`) solo en pantallas de bienvenida y vacías. Grano sutil en pantallas navy.

### 9.4 El zorro mensajero
- Aparece en: inicio de sesión, estados vacíos ("Aún no tienes postulaciones"), confirmaciones (postulación enviada, contratado), invitación a instalar la app y pantalla de carga.
- Nunca en tablas, formularios largos ni avisos de error graves.
- Pantalla de carga de la app: la colita traza la "a" del logo (misma animación de la landing, versión corta de menos de 1 s).
- Ícono de la app: la "a" con colita en naranja sobre navy (ya existe como `favicon.svg` y `apple-touch-icon.png`).
- Cuando Luis entregue su versión del zorro, se sustituye el SVG en `packages/ui` sin tocar pantallas.

### 9.5 Vocabulario de marca (de la landing)
"Cada talento tiene su lugar." · "InariTalents" (candidatos) · "Inari-users" · "Coincide contigo" · "Te avisamos".

---

## 10. Calendario al lanzamiento

Hoy es viernes 27 de noviembre de 2026; quedan 76 días. Sprints de 2 semanas con demo al cliente en cada fecha de pago (día 11).

| Sprint | Fechas | Entregable |
|---|---|---|
| S0 Cimientos | 30 nov – 4 dic | Repo, CI/CD, staging, Supabase con esquema base y RLS, sistema de diseño (tokens, íconos, componentes base), catálogos INEGI y sectores, cuentas de la pasarela de pago, Resend y Stream creadas |
| S1 Cuentas y CV | 7 – 18 dic | Registro e inicio de sesión de ambos roles, asistente de CV completo, foto, vista previa de 3 diseños. **Reunión 11 dic:** demo en staging |
| S2 Vacantes y pago CV | 21 dic – 8 ene | Publicar vacante (4 pasos), vigencias, página pública, pago y PDF del CV (la pasarela de pago + Browser Rendering). Semana del 24 y 31 de diciembre a medio ritmo |
| S3 Postulación | 11 – 22 ene | Para ti + búsqueda + coincidencia, postulación con descarte y video, mis postulaciones, bandeja de la empresa, agendar, motor de correos. **Reunión 11 ene** |
| S4 Negocio y admin | 25 ene – 5 feb | Suscripciones y prueba, base de talentos, headhunting, panel de administración, moderación, importación de pre-registros. **Beta cerrada desde 1 feb** con 5 empresas y 20 candidatos reales |
| Estabilización | 5 – 10 feb | Congelamiento de funciones el 5; pruebas de carga y seguridad; restauración de respaldo; revisión legal; decisión de salida el martes 9 |
| Lanzamiento | jue 11 feb | Cambio de dominio a la app, correo NT-30 a pre-registrados, guardia del equipo todo el día |
| v1.1 | marzo | Lo marcado S que no alcance, push, facturación |

La división del trabajo entre los tres socios y lo que debe estar listo en cada llamada con Luis está en `docs/ARQUITECTURA.md`, secciones 4 y 5.

**Ruta crítica:** cuentas de la pasarela de pago a nombre de Luis (validación puede tardar), dominio de correo calentado desde enero, decisiones PENDIENTES P-01, P-03 y P-08 antes del 18 de diciembre.

---

## 11. Decisiones pendientes con Luis

| ID | Decisión | Necesaria antes de |
|---|---|---|
| P-01 | ¿La primera descarga del CV es gratis? ¿"CV extra" significa la segunda descarga? | 18 dic |
| P-02 | ¿El perfil del candidato aparece en la base de talentos por defecto? (recomendado: sí, con aviso claro al terminar el CV) | 18 dic |
| P-03 | Plan de la prueba de 14 días (recomendado: Plus) | 18 dic |
| P-04 | ~~Duración del video~~ **Resuelto (Luis, 15 dic): 60 segundos** | — |
| P-05 | ¿El headhunting se cobra dentro de la plataforma en algún momento? | v1.1 |
| P-06 | Tratamiento fiscal de los precios (IVA incluido) con su contador | 8 ene |
| P-07 | Facturación CFDI automática en v1.1 (recomendado) | 8 ene |
| P-08 | Precios y límites de Plus y Pro (y si existe un plan Básico) | 18 dic |
| P-09 | Revisión legal de Aviso de privacidad y Términos de la plataforma | 1 feb |
| P-10 | Crear el correo de contacto y de soporte (por ejemplo hola@ y soporte@inarimex.com) | 18 dic |
| P-11 | Herramienta de analítica (PostHog o Cloudflare Web Analytics) | 4 dic |
| P-12 | ~~App en inarimex.com o en app.inarimex.com~~ **Resuelto 1 dic 2026: `app.inarimex.com`** | Cerrado |
| P-13 | Cuenta de la pasarela de pago a nombre de Luis (persona física con actividad empresarial) | 4 dic |
| P-14 | Quién modera la primera vacante de cada empresa (RN-20 promete menos de 4 horas hábiles) | 18 dic |
| P-15 | Política de reembolsos (CV que sale mal, cobro duplicado, cancelación de suscripción) | 8 ene |
| P-16 | Costo del ambiente de staging (segundo proyecto de Supabase): confirmar que entra en los servicios que paga Luis | 4 dic |

---

> **RN-27, RN-28 y RF-95 a RF-102** (empresas verificadas, entrevistas seguras, reportes, encuesta y preguntas de descarte) están en [`SEGURIDAD-EMPRESAS.md`](SEGURIDAD-EMPRESAS.md), con lo que falta aprobar con Luis. **RF-103 a RF-109** (organizaciones, usuarios, recorrido de talento, sueldo mínimo, pagos, distancia y foto) están en [`EMPRESA-SUCURSALES-Y-TALENTO.md`](EMPRESA-SUCURSALES-Y-TALENTO.md). **RF-110** (registro y organización) está en [`EMPRESA-REGISTRO.md`](EMPRESA-REGISTRO.md) y **RF-111** (campos por sector) en [`VACANTES-POR-SECTOR.md`](VACANTES-POR-SECTOR.md).

---

## 12. Fuentes

- Requerimientos originales de la demo Talentiamex (repo HummingX-BI/formularios, carpeta Talentiamex).
- Landing InariMex (repo hummingxbi-source/Landing-InariMex): paleta, tipografía, textos, beneficios de lanzamiento, esquema del pre-registro.
- Supabase, precios y cuotas del plan Pro: https://supabase.com/pricing y https://supabase.com/docs/guides/platform/billing-on-supabase
- Cloudflare Stream, precios: https://developers.cloudflare.com/stream/pricing/
- Cloudflare Browser Rendering, precios: https://developers.cloudflare.com/browser-rendering/pricing/
- React Router v7 en Cloudflare Workers: https://developers.cloudflare.com/workers/framework-guides/web-apps/react-router/
- Resend, precios y límites: https://resend.com/pricing y https://resend.com/docs/knowledge-base/what-is-resend-pricing
- Mercado Pago, comisiones: https://www.mercadopago.com.mx/herramientas-para-vender/check-out
- Openpay, precios: https://site.openpay.mx/en/pricing.html
- Stripe México, precios: https://stripe.com/en-mx/pricing y Stripe Billing: https://stripe.com/en-us/billing/pricing
- PayPal México, comisiones: https://www.paypal.com/mx/webapps/mpp/merchant-fees
- Notificaciones push en apps web de iPhone (iOS 16.4+): https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
- Ley Federal del Trabajo, artículo 133 (prohibiciones a empleadores).
- LFPDPPP publicada en el DOF el 20 de marzo de 2025 (referida en los textos legales de la landing).
