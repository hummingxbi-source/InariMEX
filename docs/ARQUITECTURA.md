# InariMex · Arquitectura v1.0

**Estado:** ACEPTADA el 1 de diciembre de 2026. Sustituye a la propuesta v0.1 del 27 de noviembre.
**Base:** `docs/REQUERIMIENTOS.md` dice **qué** se construye. Este documento dice **cómo**. Las reglas del día a día (ramas, PR, pruebas, seguridad por PR) están en [`CONTRIBUTING.md`](../CONTRIBUTING.md).
**Si hay diferencia entre documentos, manda este** para todo lo técnico.
**Lanzamiento:** jueves 11 de febrero de 2027.

## Dueños

| Parte | Qué cubre | Dueño | Prefijo de rama |
|---|---|---|---|
| **A · Candidato** | Todo lo que ve y hace el candidato | Emmanuel (Jesús Emanuel Cruz Pérez) | `a/` |
| **B · Empresa** | Todo lo que ve y hace la empresa | Juan Pablo (Rodríguez Montero) | `b/` |
| **C · Plataforma y seguridad** | Base común, servicios compartidos, administración, seguridad | Curiel (Juan Jesús Curiel García) | `c/` |

---

## 1. Vista general

```mermaid
flowchart TB
    U["Navegador o PWA<br/>app.inarimex.com"]
    subgraph CF["Cloudflare"]
        E["WAF · DDoS · Turnstile · límites de peticiones"]
        subgraph W["Worker inarimex-app (monolito modular, TypeScript)"]
            R["Rutas y páginas SSR<br/>sesión · validación Zod · permisos"]
            S["Servicios de dominio<br/>candidato · empresa · plataforma"]
            P["Repositorios<br/>única capa que toca la base"]
            R --> S --> P
        end
        E --> R
    end
    subgraph SB["Supabase Pro"]
        DB[("Postgres + RLS")]
        AU["Auth"]
        ST["Storage privado"]
    end
    X["Externos: Cloudflare Stream (video) ·<br/>Resend (correo) · pasarela de pago · Sentry"]
    U --> E
    P --> DB
    P --> AU
    P --> ST
    S --> X
    U -. "subida directa de video<br/>con URL de un solo uso" .-> X
```

**Las tres reglas que sostienen todo lo demás:**

1. **Una sola puerta.** El navegador solo habla con el Worker. **Nunca** habla directo con Supabase. La única excepción es subir el video directo a Cloudflare Stream con una URL de un solo uso que el Worker emite.
2. **Tres capas dentro del Worker.** Rutas → servicios de dominio → repositorios. Solo los repositorios conocen Supabase.
3. **Dos barreras de permisos.** El Worker revisa permisos con una función única (`autorizar`) y además la base aplica RLS. Si una falla, la otra sigue protegiendo.

---

## 2. Decisiones (ADR)

Cada decisión dice por qué conviene **hoy** y por qué conviene **después**. Para cambiar una: archivo `docs/adr/NNN-titulo.md` con contexto, opciones y decisión, discutido en un PR con aprobación de los tres.

| ADR | Decisión | Por qué hoy | Por qué a largo plazo | Estado |
|---|---|---|---|---|
| 001 | **React 19 + React Router v7 (modo framework, SSR) en Cloudflare Workers** | Soporte oficial en Workers con el plugin de Vite; el equipo ya usó React + Vite en la demo; sin React Server Components, que es menos superficie de ataque | Si se sale de Cloudflare hay adaptadores para Node y Lambda | Aceptada y confirmada (ver 2.1) |
| 002 | **Supabase Pro** (Postgres, Auth, Storage) | Acordado en el contrato; todo en un lugar | Postgres estándar: se puede mover a RDS o Aurora | Aceptada (contrato) |
| 003 | **Todo pasa por el Worker (patrón BFF).** El navegador nunca recibe llaves ni tokens de Supabase | Límites, validación, permisos y registros en un solo lugar; cookies de sesión `HttpOnly` de verdad | Migrar de proveedor no toca el frontend; se puede poner caché delante sin cambiar pantallas | Aceptada |
| 004 | **Monorepo pnpm** con TypeScript estricto | Tipos y contratos compartidos sin publicar paquetes | Un solo lugar para auditar dependencias | Aceptada |
| 005 | **Zod como contrato único** de entradas y salidas | Una sola fuente de reglas de validación | Los contratos sirven de documentación de la API si un día hay app nativa o terceros | Aceptada |
| 006 | **Openpay** para pagos; **Stripe como plan B** (comparativa en 2.2) | Comisión publicada más baja; cobros recurrentes, SPEI y efectivo | Pagos detrás de una interfaz propia: cambiar de pasarela no toca A ni B | Propuesta (se cierra con Luis) |
| 007 | **Resend** para correo, plantillas en React Email | API sencilla, registro de entregas | Amazon SES si el volumen crece; misma interfaz `correo` | Aceptada |
| 008 | **Cloudflare Stream** para videos de postulación | Convierte el formato del iPhone, enlaces firmados, cobra por minuto | El video nunca pasa por el Worker ni por la base, así que no los satura | Aceptada |
| 009 | **Cloudflare Browser Rendering** para el PDF del CV | Misma plantilla HTML que la vista previa | Se puede mover a una cola si el volumen crece | Aceptada |
| 010 | **Outbox en Postgres, vaciado por el mismo Worker** con Cron Triggers. Sin Edge Functions de Supabase y sin `pgmq` en el lanzamiento | Un solo runtime y un solo lugar donde corre código; nada se pierde si Resend falla | Si el volumen crece, el consumidor pasa a Cloudflare Queues sin cambiar a quien encola | Aceptada |
| 011 | **Contratos primero + simuladores** de servicios externos | Los tres trabajan en paralelo sin esperar llaves ni cuentas | Pruebas automáticas sin depender de terceros | Aceptada |
| 012 | **Monolito modular en tres capas** (rutas → servicios → repositorios), con módulos por dominio | Tres personas y diez semanas: un solo despliegue, un solo lugar para depurar | Un módulo nuevo es una carpeta nueva; un dominio se puede extraer a su propio Worker si algún día hace falta | Aceptada |
| 013 | **Autorización centralizada:** una función `autorizar(usuario, accion, recurso)` usada por todas las rutas, más RLS en la base | El riesgo número uno de una API es pedir el recurso de otro cambiando un id (OWASP API1:2023) | Reglas de permisos auditables en un solo archivo por dominio | Aceptada |
| 014 | **App en `app.inarimex.com`**; la landing se queda en `inarimex.com` | La landing sigue publicándose sola desde su repo; el lanzamiento no depende de un cambio de dominio | Las cookies de la app quedan aisladas de la landing y de cualquier otro subdominio | Aceptada |
| 015 | **Escala por etapas con disparadores medibles** (sección 8) | No se paga ni se mantiene lo que aún no se necesita | Cada etapa ya tiene su lugar previsto en el código | Aceptada |
| 016 | **Límites de peticiones en dos niveles:** regla de Cloudflare en rutas de acceso + límites por usuario dentro del Worker | El plan gratuito de Cloudflare solo da una regla de límite | Se evalúa Cloudflare Pro antes del lanzamiento (más reglas y WAF completo) | Aceptada |

### 2.1 Nota sobre el framework (ADR-001)

En la sesión del 1 de diciembre se habló de Next.js. Se mantiene React Router v7 por tres razones:

- En Cloudflare Workers, Next.js no corre de forma nativa: hoy Cloudflare recomienda **vinext**, una reimplementación de Next.js sobre Vite (fuente: developers.cloudflare.com/workers/framework-guides/web-apps/nextjs, consultada el 1 dic 2026). Es una pieza nueva entre el framework y la plataforma; React Router v7 tiene soporte directo.
- La calidad de UI y UX no depende de cuál de los dos se use: ambos son React, con el mismo Tailwind, Radix y Motion.
- Menos piezas del lado del servidor significa menos superficie de ataque, que es la prioridad del proyecto.

**Confirmado el 1 de diciembre de 2026:** el equipo se queda con React Router v7.

### 2.2 Comparativa de pasarelas de pago (consultada el 27 nov 2026)

Comisiones publicadas, **antes de IVA**. Ejemplos con un CV de $49 y una suscripción de $999 (precio de ejemplo; los reales los define Luis).

| Pasarela | Tarjeta | Efectivo | SPEI | Suscripciones | CV $49 | Plan $999 | Fuente |
|---|---|---|---|---|---|---|---|
| **Openpay (BBVA)** | 2.9% + $2.50 | 2.9% + $2.50 (tiendas Paynet) | $8 | Sí (cargos recurrentes) | $3.92 | $31.47 | site.openpay.mx/en/pricing.html |
| Mercado Pago | 3.49% + $4 al instante (2.95% + $4 a 30 días) | 3.79% + $4 | 3.49% + $4 | Sí, con OXXO, CLABE y periodo de prueba | $5.71 | $38.87 | mercadopago.com.mx/herramientas-para-vender/check-out |
| Stripe | 3.6% + $3 | OXXO, solo pago único | Sí | Sí, Billing cobra 0.7% extra | $4.76 | $45.96 | stripe.com/en-mx/pricing, stripe.com/billing/pricing |
| PayPal | 3.95% + $4 | No | No | Sí | $5.94 | $43.46 | paypal.com/mx/webapps/mpp/merchant-fees |
| Clip | 3.6% | Sí | No | No lo encontramos en su información pública | $1.76 | $35.96 | Ficha de Clip en App Store |
| Conekta | Las fuentes no coinciden (2.9% + $2.50 a 3.4% + $3) | | | | | | Sin tarifa oficial verificada |

**Recomendación:** Openpay. Contras a vigilar: comunidad y documentación más pequeñas que Stripe; confirmar si su red de tiendas incluye OXXO; confirmar tiempo de alta de la cuenta de Luis.
**Acción semana 0 (C, 1 día):** probar en modo de pruebas un cobro, una suscripción con prueba gratis y un webhook en Openpay. Si algo falla o la cuenta de Luis no se valida antes del 18 de diciembre, se pasa a Stripe.

---

## 3. Las capas del Worker

| Capa | Qué hace | Qué tiene prohibido |
|---|---|---|
| **Rutas** (`app/routes`) | Lee la sesión, valida la entrada con Zod, llama a `autorizar`, llama a un servicio, devuelve la respuesta o la página | Consultar la base; contener reglas de negocio |
| **Servicios de dominio** (`server/dominios/*/servicios`) | Reglas de negocio: qué significa postularse, publicar, cobrar. Orquesta repositorios y servicios compartidos | Importar el cliente de Supabase; leer cookies o encabezados |
| **Repositorios** (`server/dominios/*/repositorios`) | Consultas a Supabase. Reciben y devuelven tipos del dominio | Decidir permisos o reglas de negocio |
| **Núcleo** (`server/nucleo`, de C) | Sesión, clientes de Supabase, `autorizar`, errores, límites, bitácora, registro | Conocer reglas de A o de B |

Reglas que el CI revisa de forma automática (dependency-cruiser):

- Ningún archivo fuera de `repositorios/` y `nucleo/` importa `@supabase/*`.
- Ningún componente de interfaz importa de `server/`. Los datos llegan por loaders y actions.
- Un dominio no importa archivos internos de otro dominio: solo lo que ese dominio exporta en su `index.ts`.

### 3.1 Los dos clientes de Supabase

| Cliente | Llave | Cuándo | RLS |
|---|---|---|---|
| `clienteDeUsuario(sesion)` | Token del usuario | **Por defecto**, en toda petición de un usuario | Se aplica |
| `clienteDeServicio()` | Llave de servicio | Solo webhooks de pago, tareas programadas y acciones de administrador ya autorizadas | No se aplica |

`clienteDeServicio()` solo se puede importar desde `server/dominios/plataforma` y `server/nucleo`. Cada uso nuevo requiere aprobación de C en el PR y deja registro en la bitácora.

---

## 4. Quién hace qué

La división es **por dominio, de punta a punta**: cada quien hace sus pantallas, sus servicios, sus repositorios, sus tablas y sus pruebas. Nadie espera a nadie.

### Parte A · Candidato (Emmanuel)
- Pantallas de registro e inicio de sesión del candidato (el motor de sesión es de C).
- Asistente de CV de 5 pasos, foto, 3 diseños, vista previa A4.
- Pago y descarga del CV (pantallas y flujo; usa el servicio de pagos de C).
- Vacantes para ti, búsqueda, filtros, detalle con "Por qué va contigo".
- Postulación: preguntas de descarte y video (usa el servicio de video de C).
- Mis postulaciones, entrevistas (confirmar u otro horario), guardadas.
- Mi cuenta: visibilidad del perfil, preferencias de avisos, borrar cuenta.
- Invitación a instalar la PWA, borradores sin conexión.

**Tablas:** `candidatos`, `candidato_contacto`, `candidato_ubicacion`, `experiencias`, `formaciones`, `certificaciones`, `candidato_etiquetas`, `cv_versiones`, `cv_compras`, `respuestas_descarte`, `guardadas`.

### Parte B · Empresa (Juan Pablo)
- Registro y perfil de la empresa.
- Publicar vacante (4 pasos), vigencias y semáforo, renovar, pausar, cerrar, página pública de la vacante.
- Bandeja de postulantes, ver postulante (CV, video, descarte), mover en el embudo, notas internas.
- Agendar entrevistas.
- Base de talentos, límites por plan, invitar a postularse, listas guardadas.
- Planes y suscripción (pantallas y reglas de límites; usa el servicio de pagos de C).
- Solicitud de headhunting y vista de la terna.
- Datos de facturación de la empresa.

**Tablas:** `organizaciones`, `sucursales`, `organizacion_rfc`, `miembros`, `miembro_sucursales`, `organizacion_plan`, `verificaciones`, `seguridad_eventos`, `invitaciones_equipo`, `solicitudes_acceso`, `vacantes`, `vacante_etiquetas`, `cambios_por_revisar`, `vacante_vistas`, `preguntas_descarte`, `postulacion_descartes`, `entrevistas`, `notas_internas`, `invitaciones`, `vistas_perfil`, `listas_guardadas`, `headhunting_solicitudes`, `headhunting_ternas`, `solicitudes_factura`. Por crear: `mensajes` (Fase 3) y `reportes` (Fase 4), acordado en D-064.

### Parte C · Plataforma y seguridad (Curiel)
- Repo, CI/CD, ambientes (local, staging, producción), dominios, secretos.
- Núcleo del servidor: sesión, `autorizar`, clientes de Supabase, errores, límites de peticiones, registro.
- Esquema base, migraciones compartidas, **revisión del RLS de todas las tablas**.
- Auth: configuración, correos de autenticación, segundo factor de administradores.
- Sistema de diseño (`packages/ui`): tokens, íconos propios, componentes base, el zorro.
- PWA: manifiesto, service worker, actualizaciones, íconos.
- Servicios compartidos con interfaz y simulador: **pagos**, **correo** (outbox + plantillas), **video**, **PDF**, **almacenamiento**.
- Función de coincidencia en SQL y catálogos (sectores, etiquetas, municipios INEGI).
- Tareas programadas: vaciar outbox, vencimientos, resúmenes, limpieza de videos.
- Panel de administración: tablero, usuarios, moderación, catálogos, bitácora, exportar, importar pre-registros.
- Observabilidad (Sentry, registros), respaldos, pruebas de carga, revisión de seguridad antes del lanzamiento.

**Tablas:** `perfiles`, `postulaciones` y `postulacion_eventos` (las usan A y B; C define estados y transiciones), `planes`, `suscripciones`, `pagos`, `eventos_pago`, `cupones`, `sectores`, `puestos_sugeridos`, `etiquetas`, `municipios`, `avisos`, `correo_outbox`, `preferencias_aviso`, `preregistros_importados`, `auditoria`, `config`.

> **Por qué C concentra pagos y seguridad:** es lo que más daño hace si sale mal y conviene una sola forma de hacerlo. A y B solo llaman funciones ya probadas.
> **Riesgo que hay que cuidar:** C es la parte de la que más dependen las otras dos. Por eso su primera entrega (semana 0) son interfaces y simuladores, no implementaciones completas.

### 4.1 Cómo se evita depender del otro

1. **Semana 0 (1 a 5 de diciembre), los tres juntos, dos sesiones.** Se sube al repo:
   - el esqueleto del monorepo con CI funcionando (C),
   - el esquema completo de tablas, aunque estén vacías (cada quien las suyas, C revisa),
   - los esquemas Zod de cada entidad,
   - el mapa de rutas de toda la app,
   - tokens y componentes base del sistema de diseño (C),
   - las **interfaces** de los servicios compartidos con su simulador funcionando (C).
2. **Datos semilla** (`supabase/seed`): candidatos, empresas, vacantes y postulaciones de ejemplo. B hace la bandeja aunque A no haya terminado la postulación, y A lista vacantes aunque B no haya terminado el formulario.
3. **Simuladores.** En local y staging, `pagos.crearCheckout()` devuelve un pago de prueba; `correo.encolar()` escribe en el outbox y se ve en `/dev/correos`; `video.crearSubida()` acepta un archivo local. Cuando C conecta el servicio real, A y B no cambian su código.
4. **Si una parte necesita algo de otra**, lo pide con un *issue* y mientras usa el simulador o la semilla. Nadie edita carpetas de otro sin su revisión.

---

## 5. Estructura del repositorio

```
inarimex/
├─ apps/web/
│  ├─ app/                         lo que llega al navegador
│  │  ├─ routes/
│  │  │  ├─ (publico)/             C: inicio de sesión, legales · B: /empleos/* (vacantes públicas)
│  │  │  ├─ candidato/             A
│  │  │  ├─ empresa/               B
│  │  │  ├─ admin/                 C
│  │  │  └─ api/                   webhooks (C) y endpoints que no son pantalla
│  │  ├─ features/
│  │  │  ├─ cv/ postulacion/ busqueda/            A
│  │  │  ├─ vacantes/ bandeja/ talentos/ planes/  B
│  │  │  └─ auth/ avisos/                         C
│  │  └─ pwa/                      C
│  ├─ server/                      solo corre en el Worker, nunca llega al navegador
│  │  ├─ nucleo/                   C: sesion, autorizar, supabase, errores, limites, bitacora
│  │  └─ dominios/
│  │     ├─ candidato/             A: servicios/ repositorios/ permisos.ts index.ts
│  │     ├─ empresa/               B: servicios/ repositorios/ permisos.ts index.ts
│  │     └─ plataforma/            C: pagos/ correo/ video/ pdf/ almacenamiento/ admin/ postulaciones/
│  └─ workers/                     C: entrada del Worker y tareas programadas
├─ packages/
│  ├─ ui/                          C (A y B proponen componentes por PR)
│  ├─ esquemas/                    Zod: cada parte dueña de sus archivos, C revisa
│  ├─ correos/                     C (A y B escriben los textos de sus avisos)
│  └─ cv-plantillas/               A
├─ supabase/
│  ├─ migrations/                  cada quien sus tablas
│  ├─ seed/                        C coordina, cada parte aporta sus datos
│  └─ tests/                       pgTAP: cada parte prueba el RLS de sus tablas, C revisa
├─ e2e/                            Playwright: cada parte sus flujos críticos
├─ docs/                           requerimientos, arquitectura, adr/, pantallas, operacion.md
├─ CONTRIBUTING.md                 reglas de trabajo
├─ .github/CODEOWNERS
├─ .github/pull_request_template.md
└─ .github/workflows/              C
```

---

## 6. Datos y permisos

### 6.1 Matriz de acceso

En "Empresa", **su equipo** es el dueño más el encargado y los reclutadores de la sucursal de esa vacante (D-061). Con la sucursal o la empresa en pausa, nadie ve datos de candidatos.

`autorizar` y RLS deben garantizar esta tabla. Cada renglón tiene al menos una prueba que intenta romperlo.

| Dato | Candidato dueño | Empresa | Admin | Visitante |
|---|---|---|---|---|
| Su CV y perfil | Lee y escribe | Su equipo, si el candidato se postuló; o si es visible y lo abrieron desde la base con plan activo. Sin contacto | Lee | No |
| Correo y celular del candidato | Lee y escribe | Su equipo, solo con una entrevista confirmada por el candidato | Lee | No |
| Código postal y colonia del candidato (D-132) | Lee y escribe | No | Lee | No |
| Video de postulación | Lee el suyo | Su equipo, desde "En revisión", con enlace firmado | Lee | No |
| Entrevista | Lee y contesta las suyas | Su equipo la agenda y la cambia | Lee | No |
| Vacante publicada | Lee | Su equipo lee; dueño y encargado cambian | Todo | Lee |
| Vacante en borrador o revisión | No | Las suyas | Todo | No |
| Postulación | Lee las suyas, puede retirar | Lee y cambia estado de las de sus vacantes | Todo | No |
| Notas internas y motivo de descarte | No | Su equipo | Lee | No |
| RFC y facturas | No | Solo el dueño | Lee y resuelve | No |
| Quién abrió qué CV | No | Solo el dueño | Lee | No |
| Pagos | Los suyos | Los de su empresa | Todo | No |
| Bitácora de auditoría | No | No | Solo lectura | No |

### 6.2 Roles

- El rol vive en `perfiles.rol` y en los datos de la sesión que **solo el servidor puede escribir** (`app_metadata` de Supabase Auth). Nunca en datos que el usuario pueda editar, y nunca se acepta un rol que venga del navegador.
- Ningún formulario ni endpoint recibe `rol`, `empresa_id` ni `candidato_id` del cliente para decidir permisos: se toman de la sesión.
- Cambiar un rol es una acción de administrador que queda en la bitácora.

### 6.3 Estados de la postulación (los define C, los usan A y B)

`enviada → vista → en_revision → entrevista → contratado`, y `descartado` desde cualquiera; `retirada` solo por el candidato antes de `contratado`. Las transiciones se validan en una función SQL; nadie actualiza el campo `estado` directo.

### 6.4 Funciones SQL compartidas

- `calcular_coincidencia(candidato_id, vacante_id) → int` (C)
- `cambiar_estado_postulacion(postulacion_id, nuevo_estado, nota)` (C): registra evento, bitácora y aviso.
- `puede_ver_perfil(empresa_id, candidato_id) → bool` (C): aplica plan y límites.
- `vacantes_para_ti(candidato_id, filtros) → setof` (C con A).

---

## 7. Flujos técnicos clave

**Inicio de sesión**
1. El formulario envía correo, contraseña y el token de Turnstile al Worker.
2. El Worker valida Turnstile y el límite de intentos, y pide la sesión a Supabase Auth.
3. El Worker guarda la sesión en una cookie `__Host-sesion` cifrada, `HttpOnly`, `Secure`, `SameSite=Lax`. El navegador nunca ve el token.
4. En cada petición el Worker renueva la sesión si hace falta y crea `clienteDeUsuario(sesion)`.

**Postulación con video**
1. `POST` a preparar postulación → el Worker valida CV completo y crea un borrador.
2. Si la vacante pide video, el Worker pide a Stream una **URL de subida de un solo uso**, con duración máxima de 60 s y ligada a ese borrador.
3. El navegador sube el video directo a Stream.
4. `POST` a enviar postulación con respuestas de descarte → el Worker verifica que el video existe y es de ese candidato, calcula descarte y coincidencia, guarda y deja el aviso en el outbox.

**Pago del CV**
1. A llama a `pagos.crearCheckout()` → C crea el pago "pendiente" y el cargo en la pasarela con nuestra referencia = id del pago. El monto sale del servidor.
2. El usuario paga. La pasarela llama al webhook.
3. El Worker **verifica la firma**, guarda el evento en `eventos_pago` (id único: si llega dos veces no se procesa dos veces), **consulta el pago a la API de la pasarela**, marca el pago aprobado, genera el PDF, lo guarda en Storage privado y deja el correo en el outbox.

**Correos**
Cualquier parte llama a `correo.encolar()`, que inserta en `correo_outbox` dentro de la misma transacción del cambio que lo origina. Una tarea del Worker cada minuto toma lotes, envía con Resend, reintenta con espera creciente y registra el resultado. Los webhooks de Resend marcan rebotes y quejas.

**Tareas programadas (Cron Triggers del Worker)**

| Cada | Tarea |
|---|---|
| 1 min | Vaciar outbox |
| 1 h | Agrupar avisos de postulantes nuevos |
| Diario 3:00 | Limpieza: empresas cerradas hace 90 días, archivos que ya no se deben guardar y lo que cumplió su plazo (D-086, D-166) |
| Lunes 4:00 | Descargar la lista 69-B del SAT si cambió (D-087) |
| Diario 7:00 | Vencimientos de vacantes 5, 3 y 0 días; pruebas y suscripciones por vencer |
| Diario 8:00 | Resumen de vacantes para ti |
| Diario 3:00 | Borrar videos de vacantes cerradas hace 90 días; limpiar borradores viejos |

---

## 8. Escala por etapas

En Workers no hay servidores que balancear: la red de Cloudflare reparte el tráfico sola. Lo que se dimensiona es la base de datos. Los umbrales son criterio del equipo y **se ajustan con la prueba de carga** (RNF-21).

| Etapa | Disparador | Qué se agrega | Qué cambia en el código |
|---|---|---|---|
| **0 · Lanzamiento** | — | Worker + Supabase Pro. Caché de CDN en páginas públicas de vacantes | Nada |
| **1** | CPU de la base arriba de 60% sostenido, o lecturas con p95 arriba de 300 ms | Subir el cómputo de Supabase; revisar índices; Cloudflare Hyperdrive con caché de consultas para lecturas públicas | Repositorios de lecturas públicas |
| **2** | La búsqueda de talentos o "para ti" saturan la base | Réplica de lectura; caché en Workers KV; consumidor del outbox en Cloudflare Queues | Repositorios de búsqueda; `nucleo/` |
| **3** | Costo de Supabase mayor al equivalente en AWS por 3 meses, o límites de cómputo alcanzados | Postgres a RDS o Aurora, archivos a S3, Auth a Cognito o Supabase Auth como servicio | Solo `repositorios/` y `nucleo/supabase` |

**Lo que se hace desde el día 1 para que esto sea barato después:**
- El Worker no guarda estado: cualquier petición la puede atender cualquier instancia.
- Toda consulta vive en un repositorio (sección 3).
- Storage y pagos detrás de interfaces propias.
- Paginación por cursor en todas las listas; ninguna consulta sin límite.
- Encabezados de caché explícitos en cada ruta: públicas con caché, privadas con `no-store`.

---

## 9. Seguridad (no negociable)

Responsable general: **C**. Cada parte cumple la lista en su código y C revisa. Ningún sistema es invulnerable: el objetivo es tener varias capas, limitar el daño si una falla y enterarse rápido.

### 9.1 Identidad y sesiones
- Supabase Auth con verificación de correo; contraseñas de 10+ caracteres y revisión contra contraseñas filtradas.
- Segundo factor **obligatorio** para administradores, incluida la cuenta de HummingX.
- Sesión solo en cookie `__Host-sesion` (`HttpOnly`, `Secure`, `SameSite=Lax`). Nada de tokens en `localStorage` ni en JavaScript.
- Bloqueo temporal tras intentos fallidos; Turnstile en registro, inicio de sesión y recuperar contraseña.
- Los mensajes de error de acceso no revelan si un correo existe.

### 9.2 Permisos
- Toda ruta que toca datos llama a `autorizar` antes de llamar a un servicio. El CI falla si un loader o action nuevo no lo hace.
- Los ids de los recursos son UUID; aun así, **siempre** se verifica que el recurso sea de quien lo pide.
- Los esquemas Zod de salida deciden qué campos ve cada rol: nunca se devuelve el renglón completo de la base.
- RLS activado en **todas** las tablas; una prueba en CI falla si existe una tabla sin RLS.

### 9.3 Datos
- La llave de servicio solo en el Worker, como secreto cifrado, y solo vía `clienteDeServicio()`.
- Buckets privados; fotos, PDFs y comprobantes con URL firmada de 5 minutos.
- Videos con tokens firmados de Stream y lista de dominios permitidos.
- Datos personales enmascarados en registros y en Sentry.
- Borrado de cuenta real, con registro en bitácora.

### 9.4 Aplicación
- Toda entrada validada con Zod en el servidor, aunque ya se haya validado en el navegador.
- Consultas solo con el cliente de Supabase o SQL parametrizado; nunca concatenar texto.
- Protección CSRF: `SameSite=Lax`, verificación de `Origin` en toda petición que no sea `GET`, y ningún `GET` cambia datos.
- Encabezados: CSP estricta con nonce, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` (cámara y micrófono solo en la ruta de grabación).
- Límites de peticiones (ADR-016): regla de Cloudflare en rutas de acceso; dentro del Worker, límites por usuario y por conexión en registro, inicio de sesión, postulación, mensajes, búsqueda e invitaciones.
- Subidas: tipo y tamaño validados; imágenes re-codificadas a WebP en el servidor para quitar metadatos (ubicación GPS).
- Texto de usuarios siempre escapado; sin HTML libre.

### 9.5 Pagos
- Firma de webhooks verificada; evento guardado con id único; procesamiento idempotente.
- El monto se toma del servidor, nunca del navegador.
- El estado se confirma consultando la API de la pasarela, no solo el webhook.

### 9.6 Proceso
- Dependabot y escaneo de secretos en GitHub; `pnpm audit` en CI; versiones exactas en el lockfile.
- Revisión obligatoria en todo PR; **los otros dos socios** en cambios de RLS, pagos, auth o `nucleo/`.
- Antes del lanzamiento: revisión contra OWASP ASVS nivel 2 y OWASP API Security Top 10 (2023), escaneo con OWASP ZAP sobre staging, prueba de restauración de respaldo, rotación de todas las llaves usadas en desarrollo.
- Manual de incidentes en `docs/operacion.md`: a quién se avisa, cómo se revoca una llave, cómo se avisa a usuarios si hay una filtración (LFPDPPP).

---

## 10. Calidad y entrega

- **CI en cada PR:** Biome, TypeScript, reglas de capas (dependency-cruiser), Vitest, pgTAP (RLS), build. Playwright de los 6 flujos críticos en cada fusión a `main`.
- **Despliegue:** fusión a `main` → staging automático. Etiqueta `v*` → producción.
- **Ambientes:**

| Ambiente | Dirección | Base | Pagos |
|---|---|---|---|
| Local | `localhost:5173` | Supabase local (Docker) | Simulador |
| Staging | `staging.inarimex.com`, protegido con Cloudflare Access | Proyecto Supabase "staging" | Pasarela en modo prueba |
| Producción | `app.inarimex.com` | Proyecto Supabase "prod" | Pasarela real |

- **Medición:** Sentry (errores), Web Vitals reales, registros del Worker, tablero de Supabase.

---

## 11. Hitos con Luis (cada día 11)

Regla del equipo: **a Luis siempre se le enseña algo visual que funciona en staging**, abierto en su celular.

> **Riesgo a la vista:** al 1 de diciembre no hay código y el primer hito es el 11. Si la semana 0 se alarga, el mínimo presentable del 11 de diciembre es: staging en línea, registro e inicio de sesión reales, PWA instalable y **una** pantalla real por parte (primer paso del CV, primer paso de publicar vacante) con datos semilla. Lo demás de la lista pasa a diciembre.

### 11 de diciembre · "Ya se puede tocar"
| Parte | Debe estar |
|---|---|
| A | Registro de candidato real, asistente de CV guardando en la base, foto, vista previa de los 3 diseños, inicio del candidato con vacantes semilla |
| B | Registro de empresa real, publicar vacante de 4 pasos guardando en la base, lista de vacantes con semáforo, bandeja con postulantes semilla |
| C | Staging en línea, inicio de sesión y recuperación de contraseña con correos reales, RLS en todas las tablas creadas, sistema de diseño, **PWA instalable** |
| Preguntas para Luis | Precios y límites de planes, primera descarga gratis, duración del video, perfil visible por defecto, plan de la prueba, cuenta de la pasarela, correos de contacto, quién modera |

### 11 de enero · "El proceso completo"
| Parte | Debe estar |
|---|---|
| A | Vacantes para ti con coincidencia real, búsqueda y filtros, postulación con descarte y **video**, mis postulaciones, pago del CV en modo prueba y PDF descargable |
| B | Bandeja real con video y descarte, mover en el embudo, agendar entrevista con invitación por correo, base de talentos con límites, elegir plan y pagar en modo prueba, solicitud de headhunting |
| C | Pagos y webhooks en modo prueba, correos de los avisos principales, coincidencia, tareas programadas de vencimientos, panel de administración (tablero y moderación), bitácora |
| Preguntas para Luis | IVA y facturación, revisión legal de aviso y términos, reembolsos, textos de correos, lista de empresas y candidatos para la beta |

### 1 de febrero · Beta cerrada
5 empresas y 20 candidatos reales con acceso restringido. Todos los requerimientos "M" terminados.

### 5 de febrero · Congelamiento
Solo se corrigen errores. Pruebas de carga, revisión de seguridad, prueba de restauración del respaldo, revisión legal firmada.

### 11 de febrero · Lanzamiento
`app.inarimex.com` abierto al público, la landing cambia sus botones a la app, correo a pre-registrados, guardia de los tres todo el día.

### Margen
Si alguien termina antes, toma requerimientos "S" de **su propia parte**. Si alguien se atrasa, en la reunión del viernes se mueve un "S" a v1.1 antes que pedirle a otro que entre a su parte.

---

## 12. Pendientes técnicos

| # | Pendiente | Quién | Para cuándo |
|---|---|---|---|
| 1 | Región de Supabase (latencia contra México y lo que diga el aviso de privacidad) | C | Semana 0 |
| 3 | ¿Varios usuarios por empresa en el esquema inicial aunque la pantalla salga después? Recomendado: sí | B | Semana 0 |
| 4 | Analítica: PostHog o solo Cloudflare Web Analytics | C | Antes del 11 de enero |
| 5 | Cloudflare Pro para el dominio (más reglas de límite y WAF completo) | C, con Luis | Antes del 1 de febrero |
| 6 | Cerrar pasarela de pago (ADR-006) | C, con Luis | 18 de diciembre |
| 7 | Protección de la rama `main` en GitHub (ver `CONTRIBUTING.md`, sección 2) | C | Semana 0 |
