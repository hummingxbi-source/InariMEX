# InariMex · Propuesta de arquitectura v0.1

**Estado:** PROPUESTA para revisión del equipo. Quien defina la arquitectura la valida, la corrige y cambia el estado de cada decisión (ADR) de "Propuesta" a "Aceptada" o "Rechazada".
**Base:** `docs/REQUERIMIENTOS.md` (qué se construye). Este documento dice **cómo** y **quién**.
**Fecha:** 27 de noviembre de 2026. Lanzamiento: jueves 11 de febrero de 2027.

---

## 1. Lo que el equipo pidió (contexto para quien lea esto)

1. Proyecto **muy robusto y con muy buena seguridad**: es lo más importante.
2. **Dividido en tres partes iguales** para que cada socio trabaje a su ritmo **sin depender de los otros**.
3. Las llamadas con Luis de cada **día 11** (diciembre, enero, febrero) son hitos. En diciembre y enero se le presenta **algo visual y funcionando**, no "vamos a la mitad del backend".
4. Esas llamadas sirven también para **resolver dudas con Luis**, con notas y transcripción.
5. Para el 11 de febrero todo debe estar listo y publicado.

Todo lo de abajo está pensado para cumplir esos cinco puntos.

---

## 2. Decisiones de arquitectura (ADR)

| ADR | Decisión | Alternativas consideradas | Por qué | Estado |
|---|---|---|---|---|
| 001 | **React 19 + React Router v7 (modo framework, SSR) en Cloudflare Workers** | Next.js en Vercel; Next.js en Workers (OpenNext); Vite SPA | SSR para vacantes públicas y buscadores; soporte oficial en Workers con su plugin de Vite; mismo proveedor que la landing y el dominio. Next.js en Workers depende de un adaptador que Cloudflare ya no recomienda para proyectos nuevos | Propuesta |
| 002 | **Supabase Pro** (Postgres, Auth, Storage, pg_cron, pgmq) | AWS (RDS + Cognito + S3) | Acordado en el contrato; todo en un lugar; Postgres estándar para migrar después | Aceptada (contrato) |
| 003 | **Seguridad por renglón (RLS) como primera barrera** + API del Worker para todo lo sensible | Solo validar en la API | Si el frontend o una ruta tienen un error, la base sigue sin entregar datos ajenos | Propuesta |
| 004 | **Monorepo pnpm** con TypeScript estricto | Repos separados | Contratos compartidos (Zod, tipos de la base) sin publicar paquetes | Propuesta |
| 005 | **Zod como contrato único** entre front, API y base | Tipos sueltos | Un solo lugar para reglas de validación | Propuesta |
| 006 | **Openpay** (BBVA) para pago del CV y suscripciones; **Stripe como plan B** | Stripe, la pasarela, PayPal, Clip, Conekta | La comisión publicada más baja, depósito al banco al día siguiente, acepta persona física con actividad empresarial y tiene cobros recurrentes. Detalle en 2.1 | Propuesta (se decide en la llamada) |
| 007 | **Resend** para correo, con plantillas en React Email | Amazon SES, Postmark | API sencilla, buen registro de entregas; SES si el volumen crece mucho | Propuesta |
| 008 | **Cloudflare Stream** para videos de postulación | Supabase Storage + conversión propia | Convierte el formato del iPhone, reproduce en todo, enlaces firmados, cobra por minuto | Propuesta |
| 009 | **Cloudflare Browser Rendering** para el PDF del CV | jsPDF + html2canvas (demo); react-pdf | Misma plantilla HTML que la vista previa; PDF con texto real | Propuesta |
| 010 | **Patrón outbox** para correos y tareas lentas | Enviar directo desde la petición | Nada se pierde si el proveedor falla; reintentos; auditable | Propuesta |
| 011 | **Contratos primero + simuladores (mocks)** de servicios externos | Integrar todo desde el día 1 | Permite que los tres trabajen en paralelo sin esperar llaves ni cuentas | Propuesta |

### 2.1 Comparativa de pasarelas de pago (consultada el 27 nov 2026)

Comisiones publicadas, **antes de IVA**. Ejemplos con un CV de $49 y una suscripción de $999 (precio de ejemplo; los reales los define Luis).

| Pasarela | Tarjeta | Efectivo | SPEI | Suscripciones | CV $49 | Plan $999 | Fuente |
|---|---|---|---|---|---|---|---|
| **Openpay (BBVA)** | 2.9% + $2.50 | 2.9% + $2.50 (tiendas Paynet) | $8 | Sí (cargos recurrentes) | $3.92 | $31.47 | site.openpay.mx/en/pricing.html |
| Mercado Pago | 3.49% + $4 al instante (2.95% + $4 a 30 días) | 3.79% + $4 | 3.49% + $4 | Sí, con OXXO, CLABE y periodo de prueba | $5.71 | $38.87 | mercadopago.com.mx/herramientas-para-vender/check-out |
| Stripe | 3.6% + $3 | OXXO, solo pago único | Sí | Sí, Billing cobra 0.7% extra | $4.76 | $45.96 | stripe.com/en-mx/pricing, stripe.com/billing/pricing |
| PayPal | 3.95% + $4 | No | No | Sí | $5.94 | $43.46 | paypal.com/mx/webapps/mpp/merchant-fees |
| Clip | 3.6% | Sí | No | No lo encontramos en su información pública | $1.76 | $35.96 | Ficha de Clip en App Store |
| Conekta | Las fuentes no coinciden (2.9% + $2.50 a 3.4% + $3) | | | | | | Sin tarifa oficial verificada |

**Recomendación:** Openpay, porque cumple lo que pidió Luis (es la que menos cobra en ambos casos) y para nosotros tiene lo necesario: cobros recurrentes, SPEI, efectivo, depósito al día hábil siguiente y acepta persona física con actividad empresarial.
- **Contras a vigilar:** comunidad y documentación más pequeñas que Stripe; confirmar si su red de tiendas incluye OXXO; confirmar tiempo de alta de la cuenta de Luis.
- **Plan B: Stripe.** Es la más fácil y robusta para suscripciones (pruebas gratis, reintentos, portal del cliente, cambio de plan), pero la más cara en suscripciones.
- **Mercado Pago** queda tercera: la cuota fija de $4 pesa mucho en un CV de $49 (11.7% antes de IVA) y el dinero queda primero en su cuenta.
- Como los pagos van detrás de una interfaz propia (ADR-011), cambiar de pasarela no toca el código de A ni de B.
- **Acción semana 0 (C, 1 día):** probar en modo de pruebas un cobro, una suscripción con prueba gratis y un webhook en Openpay. Si algo falla o la cuenta de Luis no se valida antes del 18 de diciembre, se pasa a Stripe.

Para cambiar una decisión: se abre un archivo `docs/adr/NNN-titulo.md` con contexto, opciones y decisión, y se discute en el PR.

---

## 3. Vista general

```
 Usuario (PWA instalada o navegador)
   │
   ▼
 Cloudflare: DNS · WAF · Turnstile · límites de peticiones
   │
   ▼
 Worker "inarimex-app"  ── React Router SSR (páginas)  ── /api/* (acciones sensibles)
   │        │                                          │
   │        ├── Browser Rendering (PDF)                 ├── Pasarela de pago (webhooks)
   │        └── Stream (subida y reproducción de video) └── Resend (correo) vía outbox
   ▼
 Supabase Pro: Postgres + RLS + PostGIS + búsqueda de texto · Auth · Storage · pg_cron · pgmq
```

**Regla de acceso:**
- El navegador **lee** con el token del usuario directo de Supabase solo lo que RLS le permite (su CV, sus postulaciones, vacantes públicas).
- Todo lo que **escribe algo de otra persona, mueve dinero, sube archivos o llama un servicio externo** pasa por `/api/*` en el Worker, que valida con Zod, revisa permisos y usa la llave de servicio. La llave de servicio **nunca** llega al navegador.

---

## 4. División en tres partes (cada quien dueño de lo suyo)

La división es **por dominio, de punta a punta** (base, API y pantallas de su parte), no "uno hace front y otro back". Así cada quien termina cosas completas que se pueden enseñar a Luis, y nadie espera a nadie.

### Parte A · Candidato (InariTalent)
**Dueño:** _por definir en la llamada_.
- Registro e inicio de sesión del candidato (pantallas; el motor de Auth es de C).
- Asistente de CV de 5 pasos, foto, 3 diseños, vista previa A4.
- Pago y descarga del CV (pantallas y flujo; usa el módulo de pagos de C).
- Vacantes para ti, búsqueda, filtros, detalle con "Por qué va contigo".
- Postulación en un clic: preguntas de descarte y **video** (usa el módulo de video de C).
- Mis postulaciones, entrevistas (confirmar u otro horario), guardadas.
- Mi cuenta del candidato: visibilidad del perfil, preferencias de avisos, borrar cuenta.
- Invitación a instalar la PWA, modo sin conexión de los borradores.

**Tablas de las que es dueño:** `candidatos`, `experiencias`, `formaciones`, `certificaciones`, `candidato_etiquetas`, `cv_versiones`, `cv_compras`, `respuestas_descarte`, `guardadas`.

### Parte B · Empresa
**Dueño:** _por definir en la llamada_.
- Registro de empresa y perfil de la empresa.
- Publicar vacante (4 pasos), vigencias y semáforo, renovar, pausar, cerrar, página pública de la vacante.
- Bandeja de postulantes, ver postulante (CV, video, descarte), mover en el embudo, notas internas.
- Agendar entrevistas.
- Base de talentos, límites por plan, invitar a postularse, listas guardadas.
- Planes y suscripción (pantallas y reglas de límites; usa el módulo de pagos de C).
- Solicitud de headhunting y vista de la terna.
- Datos de facturación de la empresa.

**Tablas de las que es dueño:** `empresas`, `empresa_miembros`, `vacantes`, `vacante_etiquetas`, `preguntas_descarte`, `entrevistas`, `notas_internas`, `invitaciones`, `vistas_perfil`, `listas_guardadas`, `headhunting_solicitudes`, `headhunting_ternas`, `solicitudes_factura`.

### Parte C · Plataforma, pagos y seguridad
**Dueño:** _por definir en la llamada_.
- Repo, CI/CD, ambientes (local, staging, producción), dominios, secretos.
- Esquema base, migraciones compartidas, **RLS de todas las tablas y sus pruebas**.
- Auth (configuración, correos de autenticación, segundo factor de administradores).
- **Sistema de diseño** (`packages/ui`): tokens, íconos propios, componentes base, el zorro.
- PWA: manifiesto, service worker, actualizaciones, íconos.
- Servicios compartidos con su interfaz y su simulador: **pagos** (checkout, suscripciones, webhooks), **correo** (outbox + plantillas), **video** (subida y lectura firmada), **PDF** (generación), **almacenamiento** (fotos y archivos).
- Función de **coincidencia** en SQL y catálogos (sectores, etiquetas, municipios INEGI).
- Tareas programadas: vencimientos, resúmenes diarios, recordatorios, limpieza de videos.
- Panel de administración: tablero, usuarios, moderación, catálogos, bitácora, exportar, importar pre-registros.
- Observabilidad (Sentry, logs), respaldos, pruebas de carga, **revisión de seguridad** antes del lanzamiento.

**Tablas de las que es dueño:** `perfiles`, `postulaciones` y `postulacion_eventos` (las usan A y B; C define estados y transiciones), `mensajes`, `planes`, `suscripciones`, `pagos`, `eventos_pago`, `cupones`, `sectores`, `puestos_sugeridos`, `etiquetas`, `municipios`, `avisos`, `correo_outbox`, `preferencias_aviso`, `preregistros_importados`, `reportes`, `auditoria`, `config`.

> **Por qué C se queda con pagos y seguridad:** es lo que más daño hace si sale mal, y conviene que lo vea una sola persona con una sola forma de hacerlo. A y B solo llaman funciones ya probadas.

### Cómo se evita depender del otro
1. **Semana 0 (30 nov a 4 dic), los tres juntos, dos sesiones:** se acuerdan y se suben al repo:
   - el esquema completo de tablas (aunque las tablas estén vacías),
   - los esquemas Zod de cada entidad,
   - el mapa de rutas (URLs) de toda la app,
   - los tokens y componentes base del sistema de diseño,
   - las **interfaces** de los servicios compartidos con su simulador funcionando.
2. **Datos semilla** (`supabase/seed`): candidatos, empresas, vacantes y postulaciones de ejemplo. B puede hacer la bandeja aunque A no haya terminado la postulación, y A puede listar vacantes aunque B no haya terminado el formulario.
3. **Simuladores:** en local y en staging, `pagos.crearCheckout()` devuelve un pago de prueba; `correo.enviar()` escribe en el outbox y se ve en una página `/dev/correos`; `video.crearSubida()` acepta un archivo local. Cuando C conecta el servicio real, A y B no cambian su código.
4. **Si una parte necesita algo de otra**, se pide con un *issue* y mientras tanto se usa el simulador o la semilla. Nadie edita carpetas de otro sin su revisión.

### Reglas para no pisarse en el repo
- Carpetas por dueño y archivo `CODEOWNERS`: un PR que toca carpetas de otro requiere su aprobación.
- Ramas cortas desde `main` con prefijo: `a/…`, `b/…`, `c/…`. Se fusionan en menos de 3 días.
- Todo PR pasa CI (formato, tipos, pruebas, RLS) antes de fusionar; nadie sube directo a `main`.
- Migraciones con nombre de fecha y hora (`supabase migration new`); cada quien solo crea o altera **sus** tablas. Cambios a tablas de otra parte: PR con revisión del dueño.
- Cambios a `packages/ui` o `packages/esquemas`: los hace C o se aprueban por C.
- Cada viernes, 20 minutos: qué se terminó, qué se traba, qué hay que preguntarle a Luis.

---

## 5. Hitos con Luis (cada día 11)

Regla del equipo: **a Luis siempre se le enseña algo visual que funciona en staging**, abierto en su celular. El backend se demuestra a través de las pantallas.

### 11 de diciembre · "Ya se puede tocar"
| Parte | Debe estar sí o sí |
|---|---|
| A | Registro de candidato real, asistente de CV de 5 pasos guardando en la base, foto, vista previa de los 3 diseños, inicio del candidato con vacantes semilla |
| B | Registro de empresa real, publicar vacante de 4 pasos guardando en la base, lista de vacantes con semáforo, bandeja con postulantes semilla |
| C | Staging en línea con su dominio, inicio de sesión y recuperación de contraseña con correos reales, RLS en todas las tablas creadas, sistema de diseño, **PWA instalable** (Luis la instala en su teléfono durante la llamada) |
| Preguntas para Luis | Precios y límites de planes, primera descarga gratis, duración del video, perfil visible por defecto, plan de la prueba, cuenta de la pasarela, correos de contacto, quién modera |

### 11 de enero · "El proceso completo"
| Parte | Debe estar sí o sí |
|---|---|
| A | Vacantes para ti con coincidencia real, búsqueda y filtros, postulación con descarte y **video**, mis postulaciones, pago del CV en modo prueba y PDF descargable |
| B | Bandeja real con video y descarte, mover en el embudo, agendar entrevista con invitación por correo, base de talentos con límites, elegir plan y pagar en modo prueba, solicitud de headhunting |
| C | Pagos y webhooks en modo prueba, correos de los avisos principales, coincidencia, tareas programadas de vencimientos, panel de administración (tablero y moderación), bitácora |
| Preguntas para Luis | IVA y facturación, revisión legal de aviso y términos, reembolsos, textos de correos, lista de empresas y candidatos para la beta |

### 1 de febrero · Beta cerrada (sin llamada formal)
5 empresas y 20 candidatos reales usan staging o producción con acceso restringido. Todos los requerimientos "M" terminados.

### 5 de febrero · Congelamiento
Solo se corrigen errores. Pruebas de carga, revisión de seguridad, prueba de restauración del respaldo, revisión legal firmada.

### 11 de febrero · Lanzamiento
Cambio de dominio, correo a pre-registrados, guardia de los tres todo el día.

### Margen
Si alguien termina antes, toma requerimientos "S" de **su propia parte** (lista en `REQUERIMIENTOS.md`). Si alguien se atrasa, en la reunión del viernes se mueve un "S" a v1.1 antes que pedirle a otro que entre a su parte.

---

## 6. Estructura del repositorio

```
inarimex/
├─ apps/web/
│  ├─ app/routes/
│  │  ├─ (publico)/          C: inicio, legales · B: /empleos/* (vacantes públicas)
│  │  ├─ candidato/          A
│  │  ├─ empresa/            B
│  │  ├─ admin/              C
│  │  └─ api/
│  │     ├─ candidato/       A
│  │     ├─ empresa/         B
│  │     ├─ pagos/ webhooks/ C
│  │     └─ admin/           C
│  ├─ app/features/
│  │  ├─ cv/ postulacion/ busqueda/          A
│  │  ├─ vacantes/ bandeja/ talentos/ planes/ B
│  │  └─ auth/ avisos/                        C
│  ├─ app/servicios/          C: pagos, correo, video, pdf, almacenamiento (interfaz + real + simulador)
│  ├─ app/pwa/                C
│  └─ workers/                C: entrada del Worker, cron, colas
├─ packages/
│  ├─ ui/                     C (A y B proponen componentes por PR)
│  ├─ esquemas/               Zod: cada parte dueña de sus archivos, C revisa
│  ├─ correos/                C (A y B escriben los textos de sus avisos)
│  └─ cv-plantillas/          A
├─ supabase/
│  ├─ migrations/             cada quien sus tablas
│  ├─ seed/                   C coordina, cada parte aporta sus datos
│  ├─ functions/outbox/       C
│  └─ tests/                  pgTAP: cada parte prueba el RLS de sus tablas, C revisa
├─ e2e/                       cada parte sus flujos críticos
├─ docs/                      requerimientos, arquitectura, ADR, pantallas, manual de operación
├─ .github/CODEOWNERS
└─ .github/workflows/         C
```

---

## 7. Datos y permisos

### 7.1 Matriz de acceso (lo que RLS debe garantizar)

| Dato | Candidato dueño | Empresa | Admin | Visitante |
|---|---|---|---|---|
| Su CV y perfil | Lee y escribe | Lee si el candidato se postuló a su vacante, aceptó su invitación, o es visible y la empresa tiene plan con base de talentos (sin contacto) | Lee | No |
| Correo y celular del candidato | Lee y escribe | Solo si se postuló o aceptó invitación | Lee | No |
| Video de postulación | Lee el suyo | Solo de postulaciones a sus vacantes, con enlace firmado | Lee | No |
| Vacante publicada | Lee | Lee y escribe las suyas | Todo | Lee |
| Vacante en borrador o revisión | No | Las suyas | Todo | No |
| Postulación | Lee las suyas, puede retirar | Lee y cambia estado de las de sus vacantes | Todo | No |
| Notas internas | No | Las de su empresa | Lee | No |
| Pagos | Los suyos | Los de su empresa | Todo | No |
| Bitácora de auditoría | No | No | Solo lectura | No |

Cada renglón de esta tabla tiene al menos una prueba pgTAP que intenta romperlo.

### 7.2 Estados de la postulación (los define C, los usan A y B)
`enviada → vista → en_revision → entrevista → contratado` y `descartado` desde cualquiera; `retirada` solo por el candidato antes de `contratado`. Las transiciones se validan en una función SQL; nadie actualiza el campo `estado` directo.

### 7.3 Funciones SQL compartidas
- `calcular_coincidencia(candidato_id, vacante_id) → int` (C)
- `cambiar_estado_postulacion(postulacion_id, nuevo_estado, nota)` (C) registra evento, bitácora y aviso.
- `puede_ver_perfil(empresa_id, candidato_id) → bool` (C) aplica plan y límites.
- `vacantes_para_ti(candidato_id, filtros) → setof` (C con A).

---

## 8. Flujos técnicos clave

**Postulación con video**
1. A pide `POST /api/candidato/postulaciones/preparar` → el Worker valida CV completo y crea un borrador.
2. Si la vacante pide video: el Worker pide a Stream una **URL de subida directa de un solo uso**, con duración máxima de 60 s y solo para ese borrador.
3. El navegador sube el video directo a Stream (no pasa por el Worker).
4. `POST /api/candidato/postulaciones/enviar` con respuestas de descarte → el Worker verifica que el video existe y es del candidato, calcula descarte y coincidencia, guarda y deja el aviso en el outbox.

**Pago del CV**
1. A pide `POST /api/pagos/cv` → C crea el pago "pendiente" y el cargo en la pasarela con nuestra referencia = id del pago.
2. El usuario paga. la pasarela llama `POST /api/webhooks/pagos`.
3. El Worker **verifica la firma**, guarda el evento en `eventos_pago` (id único: si llega dos veces, no se procesa dos veces), consulta el pago a la API de la pasarela (nunca confía solo en el cuerpo del webhook), marca el pago como aprobado, genera el PDF con Browser Rendering, lo guarda en Storage privado y deja el correo NT-09 en el outbox.

**Correos**
Cualquier parte inserta en `correo_outbox` (función `encolar_correo`). Una tarea cada minuto toma lotes, envía con Resend, reintenta con espera creciente y registra el resultado. Los webhooks de Resend marcan rebotes y quejas.

**Tareas programadas (pg_cron)**
| Cada | Tarea |
|---|---|
| 1 min | Enviar outbox |
| 1 h | Agrupar avisos de postulantes nuevos (NT-10) |
| Diario 7:00 | Vencimientos de vacantes 5, 3, 0 días; pruebas y suscripciones por vencer |
| Diario 8:00 | Resumen de vacantes para ti (NT-07) |
| Diario 3:00 | Borrar videos de vacantes cerradas hace 90 días; limpiar borradores viejos |

---

## 9. Seguridad (no negociable)

Responsable general: **C**. Cada parte cumple la lista en su código y C revisa.

### 9.1 Identidad y sesiones
- Supabase Auth con verificación de correo; contraseñas de 10+ caracteres y revisión contra contraseñas filtradas.
- Segundo factor **obligatorio** para administradores (incluida la cuenta de HummingX).
- Sesiones en cookies `HttpOnly`, `Secure`, `SameSite=Lax`, renovadas en el servidor; nada de tokens en `localStorage`.
- Bloqueo temporal tras intentos fallidos; Turnstile en registro, inicio de sesión y recuperar contraseña.

### 9.2 Datos
- RLS activado en **todas** las tablas; una prueba en CI falla si existe una tabla sin RLS.
- La llave de servicio solo en el Worker y en funciones de Supabase, como secreto cifrado.
- Buckets privados; fotos, PDFs y comprobantes solo con URL firmada de vida corta (5 minutos).
- Videos con tokens firmados de Stream y lista de dominios permitidos.
- Datos personales enmascarados en logs y en Sentry.
- Borrado de cuenta real (no solo "desactivar"), con registro en bitácora.

### 9.3 Aplicación
- Toda entrada validada con Zod en el servidor, aunque ya se haya validado en el navegador.
- Consultas solo con el cliente de Supabase o SQL parametrizado; nunca concatenar texto.
- Protección CSRF en acciones (`/api/*` exige origen propio y token).
- Encabezados: CSP estricta con nonce, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` (cámara y micrófono solo en la ruta de grabación).
- Límites de peticiones por usuario y por conexión en registro, inicio de sesión, postulación, mensajes, búsqueda e invitaciones.
- Subidas: tipo y tamaño validados; imágenes re-codificadas a WebP en el servidor para quitar metadatos (ubicación GPS de la foto).
- Texto de usuarios (vacantes, mensajes, notas) se muestra escapado; sin HTML libre.

### 9.4 Pagos
- Firma de webhooks verificada; evento guardado con id único; procesamiento idempotente.
- El monto se toma del servidor, nunca del navegador.
- Se confirma el estado consultando la API de la pasarela, no solo el webhook.

### 9.5 Proceso
- Dependabot y escaneo de secretos en GitHub; `pnpm audit` en CI.
- Revisión de código obligatoria (1 persona) en todo PR; 2 personas en cambios de RLS, pagos o auth.
- Antes del lanzamiento: revisión contra OWASP ASVS nivel 2, escaneo con OWASP ZAP sobre staging, prueba de restauración de respaldo, rotación de todas las llaves usadas en desarrollo.
- Manual de incidentes en `docs/operacion.md`: a quién se avisa, cómo se revoca una llave, cómo se avisa a usuarios si hay una filtración (LFPDPPP).

---

## 10. Calidad y entrega

- **CI en cada PR:** Biome, TypeScript, Vitest, pgTAP (RLS), build. Playwright de los 6 flujos críticos en cada fusión a `main`.
- **Despliegue:** fusión a `main` → staging automático. Etiqueta `v*` → producción.
- **Ambientes:** local con Supabase en Docker; staging y producción en proyectos de Supabase separados.
- **Medición:** Sentry (errores), Web Vitals reales, logs del Worker, tablero de Supabase.

---

## 11. Preguntas abiertas para quien defina la arquitectura

1. ¿React Router v7 o Next.js? (ADR-001). Si es Next.js, ¿en Vercel (otro proveedor) o en Workers?
2. ¿App en `inarimex.com` o en `app.inarimex.com`?
3. ¿Supabase en qué región? (latencia contra México y lo que diga el aviso de privacidad).
4. ¿Varias personas de una misma empresa con su propio acceso (RF-07) desde la base de datos inicial aunque la pantalla salga después? (recomendado: sí).
5. ¿Analítica con PostHog o solo Cloudflare Web Analytics?
6. ¿Quién de los tres es dueño de cada parte (A, B, C)?
