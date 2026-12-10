# Decisiones y avisos del equipo

**Léelo antes de empezar a trabajar, seas persona o agente de IA.** Aquí queda lo que se decidió, lo que falta decidir y lo que una parte le pide a otra, para no depender de mensajes en el grupo.

- `ARQUITECTURA.md` manda en lo técnico y `REQUERIMIENTOS.md` en lo funcional. Este archivo registra los cambios y acuerdos del día a día. Si algo de aquí contradice a esos documentos, lo vigente es lo de aquí hasta que el documento se corrija en un PR.
- **Cómo se actualiza:** en el mismo PR que toma la decisión o que pide algo. Lo más nuevo va arriba en cada sección, con fecha, quién y el PR.
- **Pedidos a otra parte:** se anotan en la sección de esa persona. Quien lo atiende lo marca con ✅, fecha y PR. No se borra.
- **Agentes de IA:** si tu tarea toca algo de esta lista, síguelo; si vas a contradecirlo, avísale a la persona antes de escribir código.

Última actualización: 9 dic 2026 (Emmanuel: postularme y mis postulaciones, D-027; tabla `postulaciones` como apoyo a C, D-026).

---

## 1. Estado de cada parte

| Parte | Hecho (PR) | Sigue |
|---|---|---|
| **A · Candidato** (Emmanuel) | Tablas del CV con RLS (#10). Inicio y asistente de CV de 5 pasos (#11). Vista previa A4 de los 3 diseños (#12). Foto del CV y semilla con fotos (#13). Guardado automático y sin conexión (#15, fuera de la muestra). En cadena sobre #8 | Vacantes para ti (#30) y buscar y filtrar (D-025). Sigue: postularme y mis postulaciones (esperan `postulaciones` de C), guardar vacantes, pago y PDF del CV |
| **B · Empresa** (Juan Pablo; Emmanuel adelanta para el 11) | Tablas `empresas`, `empresa_miembros` y `vacantes` con RLS y pgTAP (#26). Semilla con 10 vacantes (#27). Perfil de empresa y publicar vacante en 4 pasos (#28). Mis vacantes con semáforo, pausar, reactivar y cerrar (`b/mis-vacantes`) | Bandeja de postulantes (ya existe `postulaciones`, D-026), preguntas de descarte, renovar 30 días |
| **C · Plataforma** (Curiel) | Monorepo y CI (#2), sistema de diseño (#3), esquema base (#4), núcleo de sesión (#5), acceso (#6), PWA (#7), registro (#8), encabezados (#9). Tabla `postulaciones` con su historial, RLS y pgTAP (#32, Emmanuel como apoyo; Curiel revisa) | Staging con correos reales para el 11 de diciembre |

**Orden de fusión:** #2 → #9, después #10 → #13. Van en cadena: cada PR se revisa solo en su último commit.

---

## 2. Decisiones tomadas

| ID | Fecha | Quién | Decisión | Dónde |
|---|---|---|---|---|
| D-026 | 9 dic | Emmanuel (apoyo a C); **Curiel revisa** | **Postulaciones** (ARQUITECTURA 6.3 y 6.4, RN-17, RN-18). Tablas `postulaciones` (candidato, vacante, empresa, estado, coincidencia, `respuestas_descarte`, `cumple_descarte`, `video_uid` y fechas; una por candidato y vacante) y `postulacion_eventos` (de qué estado a cuál, nota, quién y cuándo). Nadie las escribe directo, ni la llave de servicio: solo dos funciones de `public` que sacan a la persona de la sesión:<br>• `postularme(vacante_id) → uuid`: solo un candidato con CV, a una vacante publicada y vigente, una vez. Guarda la coincidencia y el primer evento.<br>• `cambiar_estado_postulacion(postulacion_id, nuevo_estado, nota)`: valida quién y la transición, deja el evento y la bitácora (sin la nota).<br>**Estados:** la empresa (o el admin con segundo factor) avanza paso a paso enviada → vista → en_revision → entrevista → contratado, sin saltar ni regresar, y descarta desde cualquiera de esos cuatro; el candidato solo retira, antes de contratado. **Contratado, descartado y retirada son finales** (6.3 dice "descartado desde cualquiera"; aquí no se descarta a alguien ya contratado). "Vista" la pone B al abrir la postulación. La nota del evento **la ve el candidato** en su línea de tiempo; las notas internas irán aparte (RF-41).<br>**Coincidencia provisional** en la base (`privado.calcular_coincidencia`): la misma fórmula de A (D-024), para que el porcentaje guardado sea el que vio el candidato; sector distinto = 0. Si A cambia la suya, se cambia también la de SQL. La versión de C (distancia INEGI y pesos en `config`) la reemplaza.<br>**Pendiente:** aviso por correo (outbox; nunca WhatsApp), `puede_ver_perfil`, llenar descarte (RN-15) y video (RN-16), y "CV completo" (hoy la base solo pide que exista el CV; lo demás lo valida el servicio de A) | #32 |
| D-025 | 9 dic | Emmanuel (A) | **Buscar y filtrar vacantes (RF-31)** en `/candidato/vacantes`: palabra clave (puesto, empresa, área, descripción o habilidad, sin importar acentos), sector, municipio, turno, "que pague al menos" ($8,000 a $20,000), tipo de contrato y "publicadas esta semana". Los filtros van en la URL (`?q=…&sector=todos`), así que la búsqueda se puede compartir; un valor que no sirve se ignora. Sin sector elegido se busca en el tuyo. Con "Todos los sectores" salen al final las de otros sectores, marcadas "Otro sector" y sin porcentaje; su detalle se abre y el zorro explica por qué no hay "Por qué va contigo". **Mientras tanto:**<br>• Se filtra en el Worker sobre las 100 publicadas más nuevas que da B (`servicios/busqueda.ts`). Con más vacantes, los filtros pasan a la consulta de B sin cambiar la pantalla.<br>• **Falta el filtro por distancia** (5, 10, 20, 40 km): espera el catálogo de municipios con coordenadas (C).<br>• Falta el desplazamiento infinito | `a/buscar-filtrar` |
| D-024 | 9 dic | Emmanuel (A) | **Vacantes para ti (RF-30) y su detalle (RF-32).** La coincidencia usa los pesos de RF-34: sector obligatorio, zona 25, turno 20, sueldo 20, habilidades y certificaciones 20, experiencia 10 y escolaridad 5. **Mientras tanto:**<br>• Se calcula en el dominio de A (`servicios/coincidencia.ts`), no en la base con pesos configurables como pide RF-34.<br>• La zona se aproxima por municipio (mismo municipio, 100 %; otro, 50 %), porque aún no hay catálogo con coordenadas (C).<br>• "Postularme" llega con la tabla `postulaciones` de C; hoy el zorro avisa que viene pronto, sin botón falso | #30 |
| D-023 | 9 dic | Emmanuel (apoyo a B); **Juan Pablo revisa** | **Semáforo de vigencia con la paleta** (RF-21 pedía verde, amarillo y rojo; se ajusta a D-013): "Quedan N días" en azul cielo (más de 5), "Vence en N días" en naranja (1 a 5) y "Vencida" con contorno naranja. El texto siempre dice lo mismo que el color. Una vacante publicada cuyo plazo pasó se ve como vencida aunque la tarea diaria de C no haya corrido. **Mis vacantes** (`/empresa`) las agrupa en activas, borradores y cerradas o vencidas; `/empresa/vacantes/:id` tiene editar, pausar, reactivar y cerrar (con confirmación). Pausar no detiene el plazo de 30 días (RN-07). **Pendiente:** "Renovar 30 días" (RF-21) y la bandeja de postulantes | `b/mis-vacantes` |
| D-022 | 9 dic | Emmanuel (apoyo a B); **Juan Pablo revisa** | **Publicar vacante en 4 pasos** (RF-20): Puesto → Condiciones → Requisitos → Revisar y publicar, en `/empresa/vacantes/nueva` y `/empresa/vacantes/:id/{puesto,condiciones,requisitos,revisar,publicada}`. El paso 1 crea el borrador y cada paso lo guarda en la base. El último paso enseña la vista previa tal como la verá el candidato. El zorro sale chico y sobrio solo en el primer ingreso, la pantalla vacía y la confirmación (IDENTIDAD 5); en formularios y listas, no. **Fuera por ahora:** preguntas de descarte (RN-15) y exigir plan para publicar (RN-10) | #28 |
| D-021 | 9 dic | Emmanuel (apoyo a B); responde la pregunta de Curiel | **Los datos de la empresa se piden al entrar por primera vez**, no en `/registro`, igual que A con D-005. `/empresa` sin empresa registrada lleva a `/empresa/perfil`: nombre comercial, tipo, sector, municipio, descripción opcional, y puesto y celular de quien registra (RF-02). RFC y razón social quedan para RF-47 (D-018) | #28 |
| D-020 | 9 dic | Emmanuel (apoyo a B); **Juan Pablo revisa** | **La vacante tiene un solo turno**, del mismo catálogo que `candidatos.turnos` (matutino, vespertino, nocturno, mixto, fines de semana), para que "Vacantes para ti" compare directo. La experiencia mínima va en meses con opciones fijas (0, 6, 12, 24, 36, 60) y la escolaridad usa los grados del CV | #26 |
| D-019 | 9 dic | Emmanuel (apoyo a B); **Juan Pablo y Curiel revisan** | **El ciclo de vida de la vacante lo cuida la base** (disparador `privado.reglas_vacante`). La empresa solo puede pedir: borrador → publicada, en revisión → borrador, publicada ↔ pausada (si no venció), y cerrar. La base pone `publicada_en`, `vence_en` (+30 días, RN-07), `cerrada_en` y el `slug`; el navegador no puede escribirlos. **RN-20:** la primera vacante de una empresa **sin verificar** pasa sola a "en revisión"; un admin con segundo factor la aprueba. Las empresas de la semilla están verificadas para que en la demo se publique al instante. Solo se borran borradores; lo demás se cierra | #26 |
| D-018 | 9 dic | Emmanuel (apoyo a B); **Juan Pablo revisa** | **RFC y razón social no van en `empresas`**, a diferencia de REQUERIMIENTOS 7.5. Irán en su propia tabla, solo para el dueño, cuando se haga RF-47 (datos de facturación). Así el candidato puede leer el perfil de la empresa completo sin ver datos fiscales. Puesto y celular de quien registra (RF-02) van en `empresa_miembros`, que solo ven su empresa y admin | #26 |
| D-017 | 9 dic | Emmanuel (apoyo a B); **Juan Pablo revisa** | **Tablas de B:** `empresas`, `empresa_miembros` y `vacantes`. Una cuenta pertenece a una sola empresa (`perfil_id` único); "mi empresa" sale de `privado.mi_empresa()` con la sesión, nunca del navegador. Igual que D-004, mientras C publica catálogos: `sector` es texto con los 3 sectores, `municipio` es texto libre y las habilidades son texto. `ubicacion` llega con PostGIS (C). **Quedan para después:** `preguntas_descarte`, datos fiscales, límite por plan (RF-24) y exigir suscripción para publicar (RN-10); mientras, la base frena en 100 vacantes abiertas por empresa | #26 |
| D-016 | 9 dic | Emmanuel (A) | **Demo del viernes 11 congelada** en la rama `demo-luis-11-dic` (commit `b28e13e`): A completa más lo de C, antes de empezar B. A esa rama no se le sube nada, salvo un arreglo urgente que apruebe Emmanuel. La Parte B y lo demás siguen en ramas `b/…`, `a/…` y `c/…`, y se juntan en `muestra-11-diciembre` | — |
| D-015 | 8 dic | Emmanuel (A) | **Barra de avance del CV en cinco tramos**, uno por paso: naranja si está listo y con contorno en el paso actual. La colita se queda para las esperas | #25 |
| D-014 | 8 dic | Emmanuel (A); **Curiel y Juan Pablo opinan** | **Identidad del zorro en toda la app** (`docs/IDENTIDAD.md`). Tres reglas:<br>1. El zorro habla en primera persona.<br>2. La colita es el símbolo de "algo está pasando".<br>3. Con medida: nada de zorro en formularios largos ni errores graves.<br>Las esperas van en tres niveles (barrita → la "a" se dibuja con su colita → el zorro te habla). La guía trae sugerencias para B (más formal) y para C | #22 |
| D-013 | 8 dic | Emmanuel (A); **falta el visto bueno de Curiel** en `packages/ui` | **Solo colores de la paleta en avisos y estados.** Fuera el verde, el rojo y el naranja pálido en mensajes: Emmanuel siente que se ven hechos con IA. Así queda:<br>• Éxito: azul marino con palomita naranja.<br>• Atención y error: sobre papel, con borde naranja (error en `orange-texto`, AA).<br>• Info: azul cielo.<br>• Listo / Falta: insignias azul marino y naranja.<br>• Textos de ejemplo de los campos: cursiva azul con "Ej.".<br>Los tokens `cumple` y `no-cumple` siguen existiendo para B ("Cumple / No cumple"), pero la app ya no los usa en mensajes. Contradice en parte REQUERIMIENTOS 9.1 (colores de estado): si se acepta, se actualiza ahí | #21 |
| D-012 | 8 dic | Emmanuel (A) | **Al abrir la app sale la pantalla de carga de inarimex.com** (misma animación de la landing, unos 3 s) y luego el contenido entra suave. Cambia REQUERIMIENTOS 9.4, que pedía una versión corta de menos de 1 s: Emmanuel prefirió la animación completa. Hoy vive en el marco del candidato (`features/recorrido/PantallaDeCarga.tsx`) | #20 |
| D-011 | 8 dic | Emmanuel (A); **falta el visto bueno de Curiel** (los íconos son suyos) | **Ícono de la app:** la "a" con la punta de la colita blanca, sobre el azul marino actual. Y en iPhone, "Ver cómo instalarla" abre una guía de 6 pasos con capturas de Safari (sin datos de nadie) | #18 (ícono), #19 (guía) |
| D-010 | 8 dic | Emmanuel (A) | **Ajustes tras probar en el celular:** el primer Inicio es un carrusel con el zorro (flechas, puntos y deslizar). Los círculos e íconos van en naranja fuerte con azul marino, no en naranja pálido; no se usa blanco sobre naranja porque no llega al contraste de RNF-06. Al agregar un trabajo, estudio o curso, el formulario se limpia, confirma qué se agregó y la página no brinca. "Seguir" avisa si quedó algo escrito sin agregar | #17 |
| D-009 | 8 dic | Emmanuel (A) lo aprueba; **falta el visto bueno de Curiel** (la ruta `/` es suya) | **Recorrido del candidato** (prospecto `docs/pantallas/m1-pwa-candidato.png`): bienvenida en `/` (ruta de C, la hizo A), primer inicio guiado por el zorro cuando el CV está en 0%, pantalla "¡Tu CV está listo!" con invitación a instalar (RF-91) y barra de pestañas abajo (Inicio, Vacantes, Postulaciones, Mi CV). Instalar: botón propio en Android con Chrome; pasos a mano en iPhone y en otros navegadores de Android; si dice "Ahora no", queda siempre disponible al final del Inicio. El asistente de CV no muestra la barra: solo el paso y su botón | #16 |
| D-008 | 8 dic | Emmanuel (A) | **Borrador sin conexión del CV en `localStorage`** del dispositivo (RF-10): solo datos del formulario, nunca tokens. La clave sale de un hash de la cuenta (otra persona en el mismo celular no lo ve) y se borra al salir. El service worker de C sigue sin guardar HTML ni datos | #15 |
| D-007 | 8 dic | Emmanuel (A), por acordar con B y C | **Rama de muestra:** `muestra-11-diciembre` junta lo que se enseña a Luis el 11 (lo de C y lo de A). Se congela: solo se le meten arreglos para la demo. Cada quien sigue desarrollando en sus ramas `a/…`, `b/…` y `c/…` hacia `main`. Curiel: si `main` no tiene todo fusionado a tiempo, staging puede salir de esta rama | `muestra-11-diciembre` |
| D-006 | 8 dic | Emmanuel (A) | **Verificación de correo obligatoria para entrar** (antes era X-01). Se corrigió el texto de RF-01 en REQUERIMIENTOS | #14 |
| D-005 | 8 dic | Emmanuel (A) | El celular y el municipio del candidato (RF-01) se piden en el **paso 1 del CV**, no en `/registro`. `/registro` se queda con lo común de los dos roles | #11 |
| D-004 | 8 dic | Emmanuel (A) | Mientras C publica los catálogos, `candidatos.sector` es texto con los 3 sectores de lanzamiento y `candidatos.municipio` es texto libre. Se migran a `sector_id` y `municipio_id` en dos pasos | #10 |
| D-003 | 8 dic | Emmanuel (A) | La foto del CV se recorta y se comprime en el celular (600 × 600 WebP, o JPEG si el navegador no sabe hacer WebP) y se guarda en el bucket privado `fotos-candidatos`. La sirve el Worker en `GET /candidato/cv/foto`; el navegador nunca la pide a Supabase | #13 |
| D-002 | 8 dic | Emmanuel (A) | El perfil del candidato es **visible por defecto** (`visible = true`), según la recomendación de P-02. Se confirma con Luis el 11 | #10 |
| D-001 | 8 dic | Emmanuel (A) | Las plantillas del CV (`packages/cv-plantillas`) usan estilos en línea y no Tailwind, para que la misma plantilla sirva para la vista previa y para el PDF (ADR-009) | #12 |

---

## 3. Por decidir

| ID | Qué | Quién decide | Propuesta | Para cuándo |
|---|---|---|---|---|
| X-04 | **Propuesta de Emmanuel (no se hace por ahora): notificaciones en el celular.** Como InariMex ya se instala como app (PWA), puede mandar notificaciones como cualquier app: en Android siempre, y en iPhone (iOS 16.4 o más) si la persona la agregó a su pantalla de inicio y aceptó el permiso tocando un botón. **Ejemplos:** vacante nueva que te queda; una empresa vio tu CV; cambió el estado de tu postulación. **El correo sigue siendo el aviso base**, y la notificación sería un extra. **Costo:** sin pagar servicios (Apple y Google las entregan gratis, y se mandan desde el mismo Worker). **Trabajo:** unos 2 a 3 días, repartidos así:<br>• **C:** llaves del servidor como secreto, que el service worker muestre la notificación y abra la pantalla correcta, y un link fijo (staging) para probar en iPhone.<br>• **A:** tabla de suscripciones con RLS y pgTAP, botón "Avísame en mi celular" y avisos al candidato.<br>• **B:** avisos que salen de la empresa (vio tu CV, cambió tu postulación).<br>Si en iPhone dicen "No permitir", ya no se puede volver a pedir, así que el botón va con buena explicación | Los tres, y se le propone a Luis | **Curiel y Juan Pablo:** revisen qué tan difícil sería en su parte y opinen aquí (sí, no o cambios). Si les late, se platica con Luis el 11 como "lo que sigue", para después del lanzamiento de la demo | Opinión antes del 11 dic |
| X-03 | Al fusionar PR en cadena: ¿merge normal o squash? CONTRIBUTING dice squash, pero con squash las ramas que van encima chocan al hacer rebase | Los tres | Merge normal para las cadenas de esta semana; squash para PR sueltos | Antes de fusionar #2 |
| X-02 | ¿La foto del CV se queda en A o pasa al servicio de **almacenamiento** de C? | Curiel | Dejarla en A para el 11. Si C la mueve a `plataforma/almacenamiento`, A solo cambia su repositorio | 18 dic |

---

## 4. Pedidos entre partes

### Para Curiel (C)

- [ ] **B reutiliza piezas que hoy viven en carpetas de A:** `Chips` y `Seleccion` (`features/cv/Seleccion.tsx`), `Zorro`, `EsperaNavegacion` y `PantallaDeCarga` (`features/recorrido/`) y los nombres de sector, turno y grado (`features/cv/textos.ts`). Solo los importa, no los edita. Cuando las muevas a `packages/ui` (IDENTIDAD 6), B cambia sus importaciones. `entrarComoEmpresa` también repite el patrón de `acceso.server.ts` de A: buen candidato para `server/nucleo`. (Emmanuel por B, 9 dic)
- [ ] **Revisa #26:** toca RLS y migraciones (CONTRIBUTING 4). Ojo: las migraciones de antes cerraban con `revoke all on all functions in schema privado`; esta solo revoca sus propias funciones, porque el cierre general le quitaba a A el permiso de `privado.ruta_foto_valida` y rompía `11_foto_candidato`. Sugerencia: que todas cierren así. (Emmanuel por B, 9 dic)
- [x] ✅ Tabla `postulaciones`, `postulacion_eventos`, `postularme` y `cambiar_estado_postulacion`, con RLS, pgTAP y la semilla de Ana, Carlos, Lucía y Diego (D-026). Hecho por Emmanuel como apoyo; **Curiel: revisa y aprueba, toca RLS**. (Emmanuel, 9 dic, #32) Pedido original: **Para la bandeja de B (RF-40) falta tu tabla `postulaciones`** (y `cambiar_estado_postulacion`). Sin ella B no puede mostrar postulantes. ¿La subes con la semilla de unas postulaciones de Ana, Carlos, Lucía y Diego a las vacantes de la semilla de B? (Emmanuel por B, 9 dic)
- [ ] **Pendientes de D-026 (postulaciones):** (1) aviso por correo al postularse (NT-10) y al cambiar de estado (NT-04), dentro de `postularme` y `cambiar_estado_postulacion` vía outbox; (2) `puede_ver_perfil` y la política nueva en las tablas de A para que la empresa lea el CV de quien se postuló; (3) pasar la coincidencia a tu versión (distancia y pesos en `config`) y exponerla a A si la quiere usar en "Para ti"; (4) si A necesita un borrador para el video (ARQUITECTURA 7, "preparar postulación"), decidir si es un estado más o una tabla aparte; (5) límite de postulaciones por usuario (RNF-34). (Emmanuel por C, 9 dic, #32)
- [ ] **Vacantes vencidas:** la tarea programada diaria (ARQUITECTURA 7) pone `estado = 'vencida'` con la llave de servicio cuando `vence_en < now()`. Mientras, el candidato ya no las ve porque RLS revisa `vence_en`. (Emmanuel por B, 9 dic)
- [ ] **Moderación (RN-20):** el panel de admin aprueba con `update vacantes set estado = 'publicada'` (o `'borrador'` para regresarla) sobre las que están `en_revision`. RLS ya lo permite al admin con segundo factor. Y marcar `empresas.verificada`. (Emmanuel por B, 9 dic)
- [ ] **Cuando existan `planes` y `suscripciones`:** RN-10 (publicar solo con suscripción o prueba activa) y RF-24 (límite de vacantes por plan). Hoy no se exige nada para publicar. (Emmanuel por B, 9 dic)
- [ ] **Filtro de palabras de RN-19** (en `config`): cuando exista, la vacante que lo active va a revisión. B lo conecta en su disparador. (Emmanuel por B, 9 dic)

- [ ] **Aviso:** como andan apurados, Emmanuel va a adelantar algo de la Parte C para la demo del 11, en ramas `c/…` con PR hacia tu rama, sin fusionar nada. Cada PR dice qué hizo y qué falta. Revísalo cuando puedas; si ya tenías algo empezado, dilo aquí para no duplicar. (Emmanuel, 8 dic)
- [ ] **Confirmar correo (propuesta que eligió Emmanuel):**
  - **Donde se abre el enlace** (por ejemplo, la compu): en vez de entrar directo a la app, una pantalla de "¡Listo, {nombre}! Tu correo está confirmado". Lleva la "a" con su colita bien definida (contorno azul marino, como el ícono), un texto que dice que, si te registraste en el celular, regreses ahí, y el botón principal "Entrar aquí".
  - **En el celular:** la pantalla de "Revisa tu correo" pregunta sola cada pocos segundos si ya se confirmó. Cuando sí, cambia a "¡Ya confirmaste!" con un botón grande "Entrar a InariMex", que lleva al inicio de sesión con el correo ya escrito, en vez del enlace chiquito de hoy.
  (Emmanuel, 8 dic)
- [ ] **Lee `docs/IDENTIDAD.md`, sección 6 (D-014):** ideas para la bienvenida, "revisa tu correo", 404, el aviso de sin conexión, los correos, el `Boton` cargando y mover `Zorro`/`Esperas` a `packages/ui`. Opina qué te late. (Emmanuel, 8 dic)
- [ ] **Opina sobre X-04** (notificaciones en el celular): es solo una propuesta de Emmanuel, no se hace por ahora. Revisa qué te tocaría y si te parece. (Emmanuel, 8 dic)
- [ ] **Falta `TURNSTILE_SECRETO` en `apps/web/.dev.vars.example`.** Sin esa variable el Worker no arranca en local (`leerEntorno` la exige). En local va la llave de prueba de Cloudflare `1x0000000000000000000000000000000AA`. (Emmanuel, 8 dic)
- [ ] Revisar #10 y #13: tocan RLS, migraciones y Storage. (Emmanuel, 8 dic)
- [ ] ¿Para cuándo los catálogos de `sectores`, `municipios` (INEGI) y `etiquetas`? A los usa para el sector, el municipio, las habilidades y las certificaciones. (Emmanuel, 8 dic)
- [ ] Re-codificar la foto en el **servidor** para quitar metadatos (ARQUITECTURA 9.4). Hoy la re-dibuja el navegador, y el servidor solo revisa que sea WebP o JPEG. (Emmanuel, 8 dic)
- [ ] Considerar mover a `server/nucleo` los ayudantes que mandan la cookie renovada también en errores y redirecciones (`app/routes/candidato/acceso.server.ts`), para que B los use igual. (Emmanuel, 8 dic)
- [ ] Accesos directos de la PWA: "Mi CV" en `/candidato/cv/datos`. "Vacantes para ti" y "Mis postulaciones" serán `/candidato/vacantes` y `/candidato/postulaciones`; A avisa aquí cuando existan. (Emmanuel, 8 dic)

- [ ] Tu CSP (`style-src 'self'`) bloquea los atributos `style=""` que llegan en el HTML, y React los usa con `style={{…}}`. A ya no usa ninguno y tiene una prueba que lo vigila (`app/features/cv/csp.test.ts`). Avisa a B o haz esa prueba general. Lo bueno: la CSP funciona. (Emmanuel, 8 dic)
- [ ] **Revisa #16:** la bienvenida en `/` reemplaza tu página provisional (D-009). El zorro (copiado del SVG de la landing) y los íconos de la barra viven en `app/features/recorrido/`; si los quieres en `packages/ui`, se mueven sin tocar pantallas. (Emmanuel, 8 dic)
- [ ] **Revisa D-013 (#21):** cambia `Aviso` y `Campo` de `packages/ui` (tuyo) para usar solo la paleta. La prueba de contraste pasa y agregué el par `sky-600` sobre `paper-2`. Tu `Turnstile` todavía usa `text-no-cumple` en su error. (Emmanuel, 8 dic)
- [ ] **Pantalla de carga (D-012):** hoy solo sale en las pantallas del candidato. Si te late que salga también en tu bienvenida (`/`) y en `/entrar`, se puede mover `PantallaDeCarga` a `root.tsx` (tu archivo). (Emmanuel, 8 dic)
- [ ] **Revisa #18:** Emmanuel pidió cambiar el ícono (D-011). Es una rama `a/` sobre `c/pwa` que solo regenera `public/iconos`; si lo apruebas, fusiónala en tu rama. (Emmanuel, 8 dic)
- [ ] **El aviso de "sin conexión" tapa el botón principal.** Es fijo abajo y cubre "Guardar y seguir" del asistente, así que sin internet no se puede tocar. ¿Le das margen inferior a la página mientras se ve, o lo pasas arriba? (Emmanuel, 8 dic)
- [ ] `apps/web/vite.config.ts`: #15 y #23 le agregan `optimizeDeps: { include: ["zod"] }` (ya está en `muestra-11-diciembre`). Solo afecta el modo desarrollo: sin eso, el borrador del CV da 504 "Outdated Optimize Dep" la primera vez. Revísalo cuando se fusione. (Emmanuel, 8 dic)
- [ ] El `Aviso` de tono atención en `packages/ui` usa `orange-100` de fondo. Emmanuel lo siente pálido; si se ajusta, que sea ahí para que cambie en todas las pantallas. (Emmanuel, 8 dic)
- [ ] `Permissions-Policy` incluye `bluetooth`, que Chrome no reconoce y marca en consola. Es inofensivo. (Emmanuel, 8 dic)
- [ ] `supabase/config.jsonc` ahora declara el bucket `fotos-candidatos` con sus fotos de prueba (#13). Se suben solas con `supabase start` y `db reset`; no hace falta `seed buckets` (en local falla con "Direct IP access is not allowed"). (Emmanuel, 8 dic)

### Para Juan Pablo (B)

- [ ] **Ya existe `postulaciones` para la bandeja (RF-40) y mover postulantes (RF-42)** (D-026). Con el token de la empresa, RLS deja leer solo las de sus vacantes: `id`, `vacante_id`, `empresa_id`, `candidato_id`, `estado`, `coincidencia` (0 a 100), `cumple_descarte` (nulo = sin preguntas; RN-15: **no** se rechaza, se muestra "No cumple"), `respuestas_descarte`, `video_uid`, `creado_en`, `actualizado_en`, y su historial en `postulacion_eventos`. Para mover: `rpc('cambiar_estado_postulacion', { p_postulacion_id, p_nuevo_estado, p_nota })` desde tu repositorio con `clienteDeUsuario`. Pon `vista` al abrir una que está `enviada`. Paso a paso (no salta ni regresa); `descartado` desde cualquiera antes de contratado. Errores: `42501` (no es tuya), `23514` con pista `transicion_invalida`, `22001` (nota de más de 500). Pestañas de RF-40: Nuevos = `enviada` y `vista`. **Todavía no puedes leer el CV** del postulante: llega con `puede_ver_perfil` (pendiente de C). La semilla trae postulaciones en tus vacantes de la demo (Clínica Santa Lucía) y en las del hospital, la fonda, el restaurante y el colegio. Para "Cumple / No cumple" falta tu tabla `preguntas_descarte`; el flujo de postulación llenará `respuestas_descarte` (forma `[{"pregunta_id", "respuesta"}]`, hasta 5) y `cumple_descarte`. (Emmanuel por C, 9 dic, #32)
- [ ] **Aviso:** como andan apurados, Emmanuel va a adelantar la Parte B para la demo del 11 (vacantes, perfil de empresa y vacantes de ejemplo), en ramas `b/…` con PR, sin fusionar nada. Cada PR dice qué hizo y qué falta. Revísalo cuando puedas; si ya tenías algo empezado, dilo aquí para no duplicar. (Emmanuel, 8 dic)
- [ ] **Lee `docs/IDENTIDAD.md`, sección 5 (D-014):** cómo meter la identidad del zorro en la parte de empresas con un tono más formal (esperas, pantallas vacías, video para empresas). Opina qué te late. (Emmanuel, 8 dic)
- [ ] **D-013:** los avisos de `packages/ui` ya no usan verde ni rojo. Para "Cumple / No cumple" los tokens siguen ahí; si los usas, revisa que combinen con la paleta. (Emmanuel, 8 dic)
- [ ] **Opina sobre X-04** (notificaciones en el celular): es solo una propuesta de Emmanuel, no se hace por ahora. Revisa qué te tocaría (avisos que salen de la empresa) y si te parece. (Emmanuel, 8 dic)
- [ ] **No uses `style={{…}}` en tus pantallas:** la CSP de C lo bloquea y la pantalla sale desarmada. Usa clases de Tailwind; para valores que cambian, aplícalos con una ref (`elemento.style.x = …`). (Emmanuel, 8 dic)
- [ ] **Semilla de B (`supabase/seed/20_empresa.sql`):** 5 empresas ficticias verificadas, 10 vacantes publicadas (4 de salud, 3 de restaurantes, 3 de escuelas) y, para la cuenta de la demo, una pausada y un borrador. Cada candidato de la semilla de A encuentra al menos una que le queda (sector, turno y sueldo). (Emmanuel por B, 9 dic)
- [ ] Para la bandeja ya hay 3 candidatos con CV completo en la semilla: Carlos (cocinero), Lucía (maestra) y Diego (primer empleo, mesero). (Emmanuel, 8 dic)

- [ ] Revisar #10 y #13 (RLS). (Emmanuel, 8 dic)
- [ ] El inicio del candidato tiene listo el lugar de "Vacantes para ti". En cuanto suban la tabla `vacantes` y su semilla, A las conecta. (Emmanuel, 8 dic)
- [x] ✅ Datos de empresa para `/registro`: se piden al entrar por primera vez en `/empresa/perfil` (D-021). (Emmanuel por B, 9 dic, #28) Pregunta original: Curiel pregunta si nombre comercial, sector, tipo y puesto se piden en el registro o al entrar por primera vez. Como referencia, A lo resolvió en el primer paso de su asistente (D-005). (Curiel, 8 dic)
- [ ] Para la bandeja: hoy RLS no deja que una empresa lea `candidatos`, `experiencias` ni `formaciones`. El acceso llega con `puede_ver_perfil` de C, más una política nueva en las tablas de A que A agrega. Pídanlo aquí cuando lo necesiten. (Emmanuel, 8 dic)

### Para Emmanuel (A)

- [ ] **Ya puedes hacer "Postularme" (RF-33) y "Mis postulaciones" (RF-36)** (D-026). Postularse: `rpc('postularme', { p_vacante_id })` con `clienteDeUsuario`; devuelve el id. El candidato sale de la sesión: no mandes `candidato_id`. Errores por su pista (`hint`): `cv_incompleto`, `vacante_no_disponible` (pausada, cerrada, vencida o borrador), `ya_postulado` (código 23505) y `sin_permiso`. Retirar: `rpc('cambiar_estado_postulacion', { p_postulacion_id, p_nuevo_estado: 'retirada' })`, solo antes de contratado. Leer: RLS deja ver solo las suyas (`postulaciones`: `vacante_id`, `estado`, `coincidencia`, `creado_en`, `actualizado_en`…) y su línea de tiempo en `postulacion_eventos` (`de_estado`, `a_estado`, `nota`, `actor_rol`, `creado_en`; ordena por `creado_en`). Muestra nombres amables (RN-18): "descartado" = "La empresa siguió con otros perfiles". No le enseñes `actor_id`. **La coincidencia guardada usa tu fórmula** (`servicios/coincidencia.ts`) copiada en SQL: si la cambias, avisa para cambiar `privado.calcular_coincidencia`. Respuestas de descarte y video (`respuestas_descarte`, `video_uid`) ya tienen columna; las llenas tú cuando hagas ese flujo (con una migración que ajuste `postularme`). (Emmanuel por C, 9 dic, #32)
- [ ] **Usa `servicioDeVacantesPublicadas(sesion, env).listar()`** de `server/dominios/empresa` (B, #28) después de `autorizar(sesion, reglasEmpresa.verVacantesPublicadas)`. Devuelve `VacanteParaCandidato`: sin dirección si la empresa la ocultó y sin datos internos. Hasta 100, de la más nueva a la más vieja; tú ordenas por coincidencia. **No cambies** `Chips`, `Seleccion`, `Zorro`, `Esperas`, `PantallaDeCarga` ni `features/cv/textos.ts` sin avisar: B los importa. (Emmanuel por B, 9 dic)
- [ ] **Ya puedes leer vacantes para "Vacantes para ti":** con el token del candidato, RLS deja ver las vacantes `publicada` con `vence_en > now()` y el perfil de las empresas que tienen alguna. Para coincidir: `sector` (mismos 3 textos), `municipio` (texto, igual que el tuyo), `turno = any(candidatos.turnos)` y `sueldo_max >= candidatos.sueldo_min`. B expone en su dominio una lectura con esquema de salida para candidatos (sin dirección si la empresa la oculta); úsala en vez de consultar la tabla directo. (Emmanuel por B, 9 dic)

- [x] ✅ Decidir X-01 (verificación de correo): obligatoria, D-006. (Emmanuel, 8 dic, #14)
- [ ] Pasar a C las rutas de "Vacantes para ti" y "Mis postulaciones" cuando existan. (Curiel, 8 dic)

---

## 5. Rutas de la app acordadas

| Ruta | Parte | Estado |
|---|---|---|
| `/registro`, `/entrar`, `/confirmar`, `/recuperar`, `/restablecer`, `/salir` | C | #6, #8 |
| `/candidato` | A | #11 |
| `/candidato/cv/datos`, `/experiencia`, `/formacion`, `/puesto`, `/diseno` | A | #11, #12 |
| `/candidato/cv/foto` (GET sirve la foto, POST la guarda o la quita) | A | #13 |
| `/` (bienvenida) | C, hecha por A (D-009) | #16 |
| `/candidato/cv` (Mi CV), `/candidato/cv/listo` | A | #16 |
| `/candidato/vacantes` (con filtros en la URL), `/candidato/vacantes/:id` | A | #30 (D-024), `a/buscar-filtrar` (D-025) |
| `/candidato/postulaciones` | A | Pantalla "muy pronto" (#16); espera `postulaciones` de C |
| `/empresa` (mis vacantes), `/empresa/perfil` (primer ingreso y perfil) | B | #28 |
| `/empresa/vacantes/nueva`, `/empresa/vacantes/:id/{puesto,condiciones,requisitos,revisar,publicada}` | B | #28 |
| `/empresa/vacantes/:id` (vacante, vigencia y acciones) | B | `b/mis-vacantes` |
| `/empresa/vacantes/:id/postulantes` (bandeja) | B | Ya existe la tabla `postulaciones` (D-026) |

---

## 6. Ver la app desde el celular (local)

La cookie de sesión es `__Host-` y `Secure`: solo funciona en `localhost` o con https. Por la IP del wifi (http) no se puede entrar. Usa un túnel https de Cloudflare:

1. `brew install cloudflared` (una sola vez).
2. Levanta la app aceptando los dominios del túnel: `__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS=.trycloudflare.com pnpm dev`
3. En otra terminal: `cloudflared tunnel --url http://localhost:5173` y abre en el celular la dirección `https://….trycloudflare.com` que imprime.

La dirección es pública mientras el túnel esté abierto. Ciérralo (Ctrl+C) al terminar y usa solo datos de prueba. Los correos de confirmación apuntan a `localhost`: ábrelos en la compu.

## 7. Cuentas de prueba en local

Contraseña de todas: `prueba-inarimex-local` (solo existen en la base local, `supabase/seed`).

| Correo | Rol | Trae |
|---|---|---|
| `candidata@prueba.test` | candidato | Ana, enfermera, con foto. **CV completo para la demo** (D-010): diseño moderno, 3 trabajos, licenciatura con cédula, 3 cursos, habilidades, idioma y lo que busca |
| `carlos@prueba.test` | candidato | Cocinero, CV completo |
| `lucia@prueba.test` | candidato | Maestra de primaria, CV completo |
| `diego@prueba.test` | candidato | Mesero, primer empleo, CV completo |
| `nueva@prueba.test` | candidato | Sofía, cuenta nueva sin CV: para enseñar la bienvenida guiada |
| `empresa@prueba.test` | empresa | Laura, Clínica Ficticia Santa Lucía (salud, Metepec, verificada). **Cuenta de la demo de B:** 2 vacantes publicadas (una vence en 3 días), 1 pausada y 1 borrador |
| `hospital@prueba.test`, `fonda@prueba.test`, `restaurante@prueba.test`, `colegio@prueba.test` | empresa | Una empresa ficticia verificada cada una, con las otras 8 vacantes publicadas (salud, restaurantes y escuelas) |
| `empresa-nueva@prueba.test` | empresa | Mario, cuenta sin empresa: para enseñar el primer ingreso y que su primera vacante pasa a revisión (RN-20) |
| `admin@prueba.test` | admin | Sin segundo factor, así que no actúa como admin |
