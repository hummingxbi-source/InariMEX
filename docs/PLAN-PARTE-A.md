# Plan de la parte A (Candidato), del 26 de diciembre al 5 de febrero

**Dueño:** Emmanuel · **Escrito:** 25 de diciembre de 2026, contra `main` en `12ec94a` (PR #95).

Es el encargo para el agente que programa la parte A. Va por fases; cada fase dice qué hacer, dónde, qué no tocar y cuándo está lista. `AGENTS.md` y `CONTRIBUTING.md` mandan sobre este documento.

## 1. Lo que decidió Luis (junta del 15 de diciembre)

Salen de la transcripción de la junta y de lo que Luis le pasó después a Emmanuel.

| # | Tema | Decisión | Le toca a |
|---|---|---|---|
| 1 | Pesos | Se quedan: zona 25, turno 20, sueldo 20, habilidades 20, experiencia 10, escolaridad 5 | A los lee de la base (fase A0) |
| 2 | Mínimo | Se muestran las de 40 % o más. Un botón "Otras" enseña el resto | A (A0) |
| 3 | Volver a postularse | Sí, 2 días después de retirarse | A (A0); la base ya está en esta rama |
| 4 | Invitar directo a entrevista | Sí, sin pasar antes por "En revisión" | B (sección 5) |
| 5 | Celular y correo | La empresa los ve cuando invita a entrevista. **Choca con D-057**, que espera a que el candidato confirme | Por decidir (sección 4) |
| 6 | Mensaje al descartar | 3 plantillas amables con el nombre del candidato; la empresa elige una | B (sección 5) |
| 7 | Video | 60 segundos | A (A3) |

También dijo: los cursos del CV se escriben libres (ya es así) y el RFC es obligatorio (ya está, RF-02). El apartado para personas con discapacidad es para después del lanzamiento: **no se construye ahora**.

## 2. Reglas para trabajar

1. Una fase = una o varias ramas `a/…` cortas sacadas de `main`. Un PR hace una cosa; guía de 400 líneas.
2. Nunca subas ni fusiones a `main`. Emmanuel prueba y fusiona. Si el PR anterior sigue abierto y lo necesitas, saca la rama de esa y dilo en el PR. Máximo 2 PR abiertos a la vez.
3. No edites carpetas de B ni de C. Las migraciones que cambian funciones suyas van en un PR aparte y las aprueba su dueño.
4. **Números:** las ramas de Curiel sin fusionar usan hasta D-126, migraciones hasta `20261224040000` y pruebas hasta la `61`. La parte A usa **D-130 en adelante**, migraciones desde `20261226…` y pruebas pgTAP desde la **70**.
5. Antes del PR: `pnpm lint`, `pnpm typecheck`, `pnpm capas`, `pnpm test`, `pnpm build` y, si tocaste la base, `pnpm exec supabase db reset` y `pnpm exec supabase test db`. Si no puedes correr algo (por ejemplo, no hay Docker), dilo en el PR y espera al CI. No digas que pasó.
6. Cada pantalla se ve bien en 360 px y en escritorio, con estados de carga, vacío y error, y un solo botón principal.
7. En cada PR: la decisión en `DECISIONES.md`, marcar el pedido que cierra en la sección 4, y los pasos para probar con cuentas de la sección 7.

## 3. Fases

| Fase | Fechas | Resultado |
|---|---|---|
| A0 · Reglas de Luis | 26 – 27 dic | 40 %, "Otras", volver a postularse, pesos de la base |
| A1 · CV que compara bien | 28 – 30 dic | Código postal, campos por sector, sueldo con el mínimo |
| A2 · La vacante completa | 31 dic – 2 ene | Todo lo que publica la empresa, y su perfil |
| A3 · Postularse completo | 3 – 6 ene | Descarte, video e invitaciones |
| A4 · Después de postularse | 6 – 9 ene | Entrevistas y mensajes |
| Ensayo | 10 ene | La demo corre dos veces seguidas |
| A5 · Pago y PDF | 12 – 22 ene | Descargar el CV por $49 |
| A6 · Privacidad y sin conexión | 23 – 30 ene | Todo lo obligatorio, para la beta del 1 feb |
| A7 · Encuesta y estabilizar | 1 – 5 feb | Congelamiento el 5 |

### A0 · Reglas de Luis

**PR 1, rama `a/reglas-de-luis` (ya empezada): volver a postularse.**

✅ Hecho el 25 de diciembre: la migración `20261226120000_volver_a_postularse.sql`, su prueba `70_volver_a_postularse.test.sql` y la aplicación. Van juntas, porque sin la aplicación la pista nueva daría error 500.

- `repositorios/postulaciones.ts`: agrega `espera_para_volver` a `MotivoRechazo` y `MOTIVOS`; en ese caso lee la fecha de `error.details` (ISO en UTC).
- `servicios/postulaciones.ts`: resultado `{ tipo: "espera"; desde: string }`. `deVacante` hoy toma la primera que encuentra: debe preferir la activa y, si no hay, la retirada más reciente.
- `routes/candidato/vacante.tsx`: con una retirada, enseña "Volver a postularme" si ya pasaron 2 días, o "Podrás volver a postularte el jueves 8 a las 10:30" (hora del centro de México).
- `routes/candidato/postulacion.tsx`: al retirar, avisa antes: "Si te arrepientes, podrás volver a postularte en 2 días".
- Pruebas: 47 horas no, 48 sí, descartado no, y la lista con una retirada y una activa de la misma vacante.

**PR 2, rama `a/minimo-y-pesos`.** ✅ Hecho el 25 de diciembre.

- **Pesos (D-108):** lee `rpc('pesos_coincidencia')` en un repositorio con `clienteDeUsuario` y pásalos a `calcularCoincidencia`, `ordenarParaTi` y `buscarVacantes`. Se quita la constante `PESOS`. Una sola lectura por petición. Tipo `PesosCoincidencia` de `@inarimex/esquemas`.
- **Mínimo de 40 %:** en `servicios/coincidencia.ts`:

  ```ts
  /** Luis, 15 dic: de 40 % para arriba; lo demás va detrás de "Otras" (D-131). */
  export const MINIMO_PARA_TI = 40;

  export function separarPorMinimo<V extends { coincidencia: Coincidencia | null }>(vacantes: V[]) {
    const paraTi: V[] = [];
    const otras: V[] = [];
    for (const v of vacantes)
      (v.coincidencia && v.coincidencia.porcentaje >= MINIMO_PARA_TI ? paraTi : otras).push(v);
    return { paraTi, otras };
  }
  ```

  - `/candidato` y `/candidato/vacantes` sin filtros enseñan solo `paraTi`. Al final, "Ver otras vacantes" lleva a `/candidato/vacantes?otras=1`, que enseña las de su sector con menos de 40 % y luego las de otros sectores.
  - Si buscó o filtró, no hay mínimo: pidió algo concreto.
  - Con el CV incompleto tampoco: el porcentaje todavía no dice nada.
  - Si no hay ninguna de 40 % o más, el zorro lo explica y "Ver otras vacantes" es el botón principal.
  - `esquemaFiltrosVacantes` es de C: agrega `otras` en este PR y pide su revisión.
- **Límite al postularse (D-090):** `await crearLimite(env.LIMITE_POSTULAR, "postular")(usuario.id)` en la action de la vacante. El 429 se explica con un texto amable.
- **Reportar (D-096):** enlace "Reportar vacante" en el detalle y en cada postulación, a `/reportar/vacante/<id>`.
- **Mi cuenta:** Curiel ya la construyó en `c/cambiar-contrasena` y las que siguen (D-119 a D-125), sin fusionar. **No la hagas.** Mientras `/cuenta` no esté en `main`, solo enlaza `/cuenta/borrar` (D-084).

**Lista cuando** Ana ve el mismo porcentaje que Laura para la misma postulación nueva, y se retira y vuelve según la regla.

### A1 · CV que compara bien

- ✅ (25 dic, D-132) **Código postal y colonia** en el paso 1 (RF-108, D-049): 5 dígitos y texto libre. Sin calle ni número. Di para qué es y que la empresa no los ve. Van en una tabla con el mismo candado que `candidato_contacto`, no en `candidatos`: la empresa lee columnas del CV con `abrir_cv`.
- **No calcules kilómetros todavía.** Falta que Curiel resuelva el catálogo de códigos postales y su licencia. La zona se sigue comparando por municipio.
- ✅ (25 dic, D-134) **Campos por sector en el CV** (D-052, `VACANTES-POR-SECTOR.md`): salud, guardias, área y cédula; restaurantes, apertura, cierre, partido y área; escuelas, nivel, materias y horas libres. Mismas claves que `campos_sector` de la vacante (`packages/esquemas/src/empresa.ts`), para poder compararlas. Todo opcional: el CV se sigue terminando en 5 minutos.
- ✅ (25 dic, D-133) **Sueldo contra el mínimo del rango** (D-057): hoy se compara con el máximo en dos lugares, `servicios/coincidencia.ts` y `privado.calcular_coincidencia` (C). Se cambian juntos, en un PR que aprueba Curiel, con los mismos casos en Vitest y en pgTAP.
- ✅ (25 dic, D-132) **"Sobre ti":** aviso de no escribir ahí el teléfono ni el correo.
- **La foto se queda** hasta que Luis conteste (D-050). El pago por hora clase espera a Emmanuel y Juan Pablo.

**Lista cuando** la función de la base y la de TypeScript dan el mismo número con los mismos casos.

### A2 · La vacante completa

- ✅ (25 dic, D-135) Detalle (`PEDIDOS-DE-B-PARA-A-Y-C.md`, sección 3, puntos 6, 12 y 14): sucursal y domicilio, "antes de impuestos", propinas, guardias, jornada, aviso de honorarios, "Empresa verificada" y aviso de cuenta general.
- ✅ (25 dic, D-136) En pausa: "No disponible por ahora".
- ✅ (25 dic, D-136) Al abrirla, inserta en `vacante_vistas` una sola vez por persona. Un `GET` no cambia datos: hazlo desde una action.
- ✅ (25 dic, D-137) Perfil de la empresa del lado del candidato (punto 13): logo, descripción, sucursales y vacantes abiertas. La frase de respuesta espera la función de Juan Pablo.

**Lista cuando** las vacantes de los tres sectores de la semilla enseñan sus campos propios.

### A3 · Postularse completo

- ✅ (26 dic, D-138) **Un paso de revisión** antes de enviar: qué recibirá la empresa (RF-33). Si no hay preguntas ni video, sigue siendo un botón.
- ✅ (26 dic, D-138) **Descarte:** lee `preguntas_descarte` (`id`, `orden`, `texto`) y manda `p_respuestas: [{ pregunta_id, respuesta }]`. Nunca pidas `respuesta_esperada` ni digas que no cumplió (D-041). Pista nueva: `faltan_respuestas`.
- ✅ (26 dic, D-139) **Invitaciones:** lee `invitaciones`; "Postularme" usa el flujo normal y "No me interesa" llama a `rechazar_invitacion`. Enseña que vencen a los 14 días.
- **Video (RF-35):** `MediaRecorder` con cámara frontal, cuenta regresiva y corte a los 60 segundos, repetir y ver antes de enviar. Si no se puede grabar, subir uno de la galería de máximo 60 segundos.
  - La ruta manda su propio `Permissions-Policy: camera=(self), microphone=(self)` (`server/nucleo/encabezados.ts` lo permite). La política se fija al cargar el documento: entra a esa pantalla con `reloadDocument`.
  - El servicio de video es de C y **no existe**. Escribe la interfaz que necesitas (`crearSubida`, `confirmar`) con un simulador que solo corra en local, detrás de una bandera apagada fuera de ahí, y deja el pedido a Curiel. No contrates ni configures Stream.
  - También le toca a C que la CSP deje ver la grabación (`media-src blob:`) y subirla (`connect-src`).
  - Prueba en iPhone con Safari y en Android con Chrome: pídeselo a Emmanuel.

**Lista cuando** Ana se postula con 3 preguntas y un video de prueba, y Laura ve las respuestas.

### A4 · Después de postularse

- ✅ (28 dic, D-180 y D-181) **Todas las vacantes, no solo las 100 más nuevas (D-163):** el detalle y la postulación leen por id; las listas las filtra la base, con páginas.
- ✅ (28 dic, D-182) **Entrevistas:** todas las de la postulación, con empresa, domicilio o enlace, hora del centro de México y quién recibe. `responder_entrevista` con `confirmada`, `cambio_pedido` o `cancelada`. Pista `empresa_pausada`: no acudir.
- ✅ (28 dic, `AVISO_AL_CONFIRMAR` en `features/postulaciones/entrevista-textos.ts`) **Aviso del contacto** junto al botón, en una sola constante: "Al confirmar, la empresa podrá ver tu celular y tu correo". Cambia si se decide lo de la sección 4.
- ✅ (28 dic, D-182) **Entrevista segura (RF-99):** compartir con alguien de confianza (`navigator.share`, con copiar como respaldo), "Nadie te puede cobrar por una entrevista", reportar y la Línea Nacional contra la Trata, 800 5533 000.
- ✅ (28 dic, D-183) **Mensajes (RF-115):** lee `mensajes`, escribe con `enviar_mensaje` y marca con `marcar_mensajes_leidos`. Si el texto parece traer un contacto, avisa y no bloquea. Pista: `hilo_cerrado`. Sustituye el "Mensaje nuevo" que hoy vive en `localStorage` (`features/postulaciones/vistos.ts`).
- ✅ (28 dic, D-184) **De punta a punta (D-109):** `e2e/candidato/` con CV y postulación, según `e2e/LEEME.md`.

**Lista cuando** corre completo: Ana se postula, Laura la invita, Ana confirma y se escriben.

### A5 · Pago y PDF

- ✅ (28 dic, D-185 y D-186) **La parte de A, con simuladores que solo existen en local:** "Descargar PDF · $49" con el precio del servidor, pendiente, pagado y rechazado, "Mis compras" con comprobante, y la vista previa con marca de agua mientras no se pague. Un pago solo cuenta cuando lo confirma la pasarela. La opción de regalarlo a quien fue contratado está apagada (pregunta para Luis).
- **Espera a C, y C a Luis (P-13):** la pasarela y el servicio que hace el PDF. Mientras, en staging y producción Mi CV dice "Muy pronto".

### A6 · Privacidad y sin conexión

- ✅ (28 dic, D-188 a D-191) Ocultar mi perfil a ciertas empresas (y todas sus sucursales), "2 empresas vieron tu CV esta semana" sin decir cuáles, y "¿Sigues buscando?" a los 60 días (D-048). La base de talentos es de B y la tarea programada de C: van con su revisión. **Falta de C** la tarea diaria y el correo; sin eso la pregunta no le sale a nadie.
- ✅ (28 dic, D-192) Borrador del CV sin conexión (RF-92). La rama vieja `a/cv-autoguardado` sirve de referencia; hazlo de nuevo sobre `main`.

### A7 · Encuesta y estabilizar

- ✅ (28 dic, D-193 a D-195) **Encuesta** de 6 preguntas un día después de la entrevista y una más a los 15 días (`SEGURIDAD-EMPRESAS.md`, sección 5). Solo la ve Luis: lo grave le llega a su cola de reportes. **Falta de C** la pantalla con los resultados y el correo que invita a contestarla.
- **Estabilizar:** solo errores de la beta, desde el 1 de febrero.

**Estado al 28 de diciembre:** todo lo que depende solo de A está programado. Lo que no se programó, por qué, y el orden para fusionar están al final de `PRUEBAS-PARTE-A.md`.

## 4. Por decidir

| Qué | Opciones | Mientras tanto |
|---|---|---|
| ¿Cuándo ve la empresa el celular y el correo? | **Luis:** al invitar. **D-057 (hoy en la base):** cuando el candidato confirma. Con la de Luis y la invitación directa, una empresa podría sacar el teléfono de todos sus postulantes con solo mandarles una invitación | Se queda como está. Lo deciden Emmanuel y Juan Pablo, y le avisan a Luis |

Las dos opciones dejan contar cuántas entrevistas se agendan, que es para lo que Luis lo pidió.

## 5. Lo que le toca a otros

**Juan Pablo (B)**
- **Invitar directo:** `cambiar_estado_postulacion` y `agendar_entrevista` solo aceptan desde `en_revision`. Que acepten también desde `enviada` y `vista`. Ojo: `video_de_postulacion` busca el evento `en_revision`; si se salta, la empresa no podría ver el video. Que acepte también `entrevista`.
- **3 plantillas al descartar** en `FormDescartar` (hoy es un texto libre opcional). Propuesta:
  1. "Hola, {nombre}. Gracias por postularte a {puesto}. En esta ocasión seguimos con otra persona. Te deseamos mucho éxito en tu búsqueda."
  2. "Hola, {nombre}. Gracias por tu tiempo y tu interés en {puesto}. Esta vez buscamos un perfil distinto, y nos dio gusto conocer el tuyo."
  3. "Hola, {nombre}. Gracias por postularte. La vacante de {puesto} ya se cubrió. Te invitamos a ver nuestras otras vacantes en InariMex."

**Curiel (C)**
- Revisar `20261226120000_volver_a_postularse.sql`: cambia `postulaciones` y `postularme`.
- **Choque al fusionar sus ramas:** `20261223230000_contrasena_cambiada.sql` y `20261224010000_dispositivo_nuevo.sql` vuelven a crear `correo_outbox_tipo_check` sin `mensaje_nuevo` (lo agregó B en `20261223170000`). Con eso, `enviar_mensaje` fallaría. También se repiten D-115 y D-116 y los números de prueba 54 a 60.
- Fechas para el servicio de video y para la pasarela con el PDF. El hito del 11 de enero los pide (ARQUITECTURA, sección 11).
