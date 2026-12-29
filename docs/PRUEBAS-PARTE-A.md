# Revisar la parte A paso a paso

Para Emmanuel. Dice cómo abrir la app en tu Mac y en tu celular, y qué probar en cada fase, de la A0 a la A7. Al final están el orden para fusionar los PR, lo que espera a Curiel y a Juan Pablo, y lo que sigue por decidir.

**¿Necesito tener el proyecto corriendo en mi Mac? Sí.** La parte A todavía no está publicada en ningún lado. Corre en tu computadora con una base de datos de prueba, así que nada de lo que hagas aquí llega a inarimex.com ni a personas reales. Puedes equivocarte y empezar de cero las veces que quieras.

**Cómo usar esta guía:** no tienes que hacerla de una vez; cada fase se revisa sola. Cada paso tiene un número. Si algo no sale como dice, o quieres cambiarlo, basta con decir el número y qué viste: "En A2.3 no sale el domicilio".

**Rama para revisar todo junto:** `a/revision-parte-a`. Junta todos los PR abiertos de la parte A. Es solo para revisar: los cambios se fusionan desde sus PR, nunca desde ella.

## 1. Preparar tu Mac (solo la primera vez)

### Opción fácil: que lo haga Claude Code

Abre Claude Code en tu Mac, en la carpeta donde guardas tus proyectos, y pégale esto:

```text
Prepara el proyecto hummingxbi-source/inarimex para que lo corra en esta Mac. Sigue docs/PRUEBAS-PARTE-A.md de la rama a/revision-parte-a, sección 1, opción a mano. Revisa qué ya tengo instalado y pregúntame antes de instalar algo. No subas cambios ni toques nada en la nube. Al terminar, deja corriendo pnpm dev y dime qué dirección abrir.
```

### Opción a mano

1. Instala [Docker Desktop](https://www.docker.com/products/docker-desktop/) y ábrelo. Tiene que estar abierto cada vez que uses la app: ahí vive la base de datos de prueba.
2. Instala [Node 24](https://nodejs.org/). Luego abre la app **Terminal** de tu Mac y corre:

   ```bash
   npm i -g pnpm@12.26.0
   ```

3. Baja el proyecto. Si ya lo tienes, entra a su carpeta y salta el `git clone`:

   ```bash
   git clone https://github.com/hummingxbi-source/inarimex.git
   cd inarimex
   git fetch
   git checkout a/revision-parte-a
   pnpm install
   ```

4. Prende la base de datos. La primera vez baja varios archivos:

   ```bash
   pnpm exec supabase start
   ```

5. Crea el archivo con las llaves de tu base local. Si ya tenías uno, no lo cambia:

   ```bash
   [ -f apps/web/.dev.vars ] || {
     eval "$(pnpm exec supabase status -o env 2>/dev/null)"
     cat > apps/web/.dev.vars <<FIN
   SUPABASE_URL=$API_URL
   SUPABASE_LLAVE_PUBLICA=$PUBLISHABLE_KEY
   SUPABASE_LLAVE_SERVICIO=$SECRET_KEY
   SESION_SECRETO=$(openssl rand -base64 32)
   TURNSTILE_SECRETO=1x0000000000000000000000000000000AA
   FIN
   }
   ```

## 2. Abrir la app (cada vez)

1. Abre Docker Desktop.
2. En la Terminal, dentro de la carpeta `inarimex`:

   ```bash
   git checkout a/revision-parte-a && git pull
   pnpm install
   pnpm exec supabase start
   pnpm exec supabase db reset
   pnpm dev
   ```

3. Abre <http://localhost:5173> en Chrome. Deja la Terminal abierta: si la cierras, la app se apaga.

`supabase db reset` deja los datos de prueba como nuevos. **Córrelo antes de empezar cada fase** y también cuando quieras repetir algo. Solo borra tu base local.

Para terminar: Ctrl+C en la Terminal y `pnpm exec supabase stop`.

| Dirección | Para qué |
|---|---|
| <http://localhost:5173> | La app |
| <http://127.0.0.1:55324> | Los correos que manda la app. Aquí llegan todos; ninguno sale a internet |
| <http://127.0.0.1:55323> | Las tablas de la base, para los pasos que piden "corre esto en SQL Editor" |

### Verla del tamaño de un celular, en tu Mac

En Chrome: menú Ver → Opciones para desarrolladores → Herramientas para desarrolladores. Toca el ícono de celular y escribe 360 de ancho.

### Abrirla en tu celular de verdad

Hace falta para grabar video y para compartir una entrevista.

1. Una sola vez: `brew install cloudflared`.
2. Apaga `pnpm dev` con Ctrl+C y préndelo así:

   ```bash
   __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS=.trycloudflare.com pnpm dev
   ```

3. En otra ventana de Terminal:

   ```bash
   cloudflared tunnel --url http://localhost:5173
   ```

4. Abre en tu celular la dirección que termina en `trycloudflare.com`.

Esa dirección es pública mientras esté abierta. Ciérrala con Ctrl+C al terminar y usa solo las cuentas de prueba.

## 3. Cuentas

La contraseña de todas es `prueba-inarimex-local`.

| Correo | Quién es |
|---|---|
| `candidata@prueba.test` | **Ana**, enfermera, con su CV completo. Es la que más vas a usar |
| `carlos@prueba.test` | Carlos, cocinero |
| `lucia@prueba.test` | Lucía, maestra |
| `diego@prueba.test` | Diego, mesero, primer empleo |
| `nueva@prueba.test` | Sofía, cuenta recién creada, sin CV |
| `empresa@prueba.test` | **Laura**, de la Clínica Ficticia Santa Lucía. Es la empresa que recibe a Ana |
| `admin@prueba.test` | El panel de Luis. Solo para A7.8; pide una app de códigos en tu celular, como Google Authenticator |

Para tener a Ana y a Laura abiertas a la vez, abre una en Chrome normal y la otra en una ventana de incógnito.

## 4. En todas las pantallas, fíjate en esto

- Se ve bien a 360 px de ancho y en tu Mac. Nada se sale a los lados.
- Hay un solo botón naranja por pantalla.
- Los textos se entienden y suenan a México.

Las pruebas automáticas ya abren la app en un navegador, a 360 px y en escritorio, y revisan que los botones funcionen. **Ninguna persona ha visto con calma cómo se ven las pantallas nuevas:** eso te toca a ti.

## A0. Reglas de Luis

- [ ] **A0.1** Entra con Carlos → Postulaciones → "Cocinero o cocinera de línea" → "Retirar mi postulación". Antes de confirmar avisa de los 2 días.
- [ ] **A0.2** Confirma y toca "Ver la vacante". Dice desde qué día y a qué hora puede volver, sin botón para postularse.
- [ ] **A0.3** Para no esperar 2 días, corre esto en SQL Editor y recarga la vacante. Ya sale "Volver a postularme":

  ```sql
  alter table public.postulacion_eventos disable trigger user;
  update public.postulacion_eventos set creado_en = now() - interval '48 hours' where a_estado = 'retirada';
  alter table public.postulacion_eventos enable trigger user;
  ```

- [ ] **A0.4** Entra con Ana → Vacantes. Todas dicen 40 % o más. Hasta abajo, "Ver otras vacantes" enseña las que coinciden menos.
- [ ] **A0.5** Abre cualquier vacante. Hasta abajo está "Reportar vacante".

## A1. El CV

- [ ] **A1.1** Entra con Sofía (`nueva@`). Sale la bienvenida con el zorro. Desliza las 4 tarjetas y toca "Empezar mi CV".
- [ ] **A1.2** Llena los 5 pasos con datos inventados. Debe tomar unos 5 minutos y terminar en "¡Lo lograste!".
- [ ] **A1.3** Con Ana → Mi CV → Tus datos → Seguir. En código postal escribe `521` y toca Seguir: dice que son 5 dígitos.
- [ ] **A1.4** Con Ana → Mi CV → Lo que buscas: salen guardias y áreas de hospital. Con Carlos salen apertura, cierre y turno partido. Con Lucía, nivel, materias y horas libres.
- [ ] **A1.5** Con Ana, abre la vacante "Enfermera de consulta externa": dice 84 % porque paga menos de lo que ella pide. En Mi CV → Lo que buscas, baja el "Desde" a 13,000 y vuelve a verla: el porcentaje sube.

## A2. La vacante completa

- [ ] **A2.1** Con Ana, abre "Enfermera o enfermero de quirófano": dice Hospital Ficticio Jardín Neza, su domicilio, guardias de 12 x 36, la cédula y "Antes de impuestos".
- [ ] **A2.2** Toca "Ver la empresa y sus vacantes": salen sus dos sucursales, cada una con su domicilio y sus vacantes.
- [ ] **A2.3** En Vacantes → Más filtros → "Todos los sectores", abre "Mesero o mesera": dice "+ propinas". Abre "Maestra o maestro de inglés para secundaria": avisa que es por honorarios.
- [ ] **A2.4** Con Laura, abre la vacante "Enfermera de urgencias pediátricas": "Personas que la vieron" dice 0. Ábrela con Ana y recarga la de Laura: dice 1, y ya no vuelve a sumar con Ana.
- [ ] **A2.5** Con Laura, pausa "Auxiliar de enfermería". Con Ana, abre esa postulación: dice que la vacante no está disponible por ahora.

## A3. Postularse, invitaciones y video

- [ ] **A3.1** Con Ana, abre "Enfermera de urgencias pediátricas" → "Postularme". Contesta Sí, No y Sí, mira lo que va a recibir la empresa y envía. A Ana nadie le dice que no cumplió.
- [ ] **A3.2** Con Laura, abre esa vacante → Postulantes. Dice "Ocultamos 1 persona que no cumple los requisitos". Toca "Ver a todos" y abre a Ana: están sus 3 respuestas y dice "No cumple".
- [ ] **A3.3** Con Ana, en el Inicio sale una invitación y "Ver tus 2 invitaciones". En la de hospitalización toca "No me interesa": desaparece.
- [ ] **A3.4** Abre la otra, "Jefa o jefe de piso de enfermería", y postúlate con un toque. La invitación ya no sale.

### Video de la postulación (PR 117)

Hazlo en tu celular, con el túnel de la sección 2. Falta probarlo en un iPhone con Safari y en un Android con Chrome.

- [ ] **A3.5** Con Ana, abre "Enfermera o enfermero de vacunación" → "Postularme". Contesta las 3 preguntas y da permiso a la cámara.
- [ ] **A3.6** Graba unos segundos, mira el video y repítelo. Se corta solo a los 60 segundos.
- [ ] **A3.7** Envía. En tu postulación sale "Ver mi video".
- [ ] **A3.8** Corre `db reset` y repite negando el permiso de la cámara: te deja elegir un video de tu galería.

En internet el video sigue apagado hasta contratar el servicio que los guarda; ahí la vacante dice "muy pronto".

## A4. Después de postularse

Corre `supabase db reset` antes de empezar.

### Entrevista

- [ ] **A4.1** Entra con Ana. Arriba del Inicio dice "Confirma tu entrevista con Clínica Ficticia Santa Lucía". Tócalo.
- [ ] **A4.2** Están el día y la hora, el domicilio con "Ver en el mapa", quién la recibe y las indicaciones. Junto a "Confirmo" dice que la empresa podrá ver su celular y su correo.
- [ ] **A4.3** Toca "Compartir con alguien de confianza". En el celular se abre el menú para mandarlo; en la Mac puede copiarse. Pégalo en una nota: trae puesto, empresa, cuándo, dónde y quién la recibe.
- [ ] **A4.4** Abajo dice "Nadie te puede cobrar por una entrevista", con el enlace para reportar y la Línea Nacional contra la Trata.
- [ ] **A4.5** Antes de confirmar, entra con Laura y abre a Ana en "Enfermera o enfermero general": todavía no ve su celular. Con Ana toca "Confirmo". Recarga la de Laura: ahora sí lo ve.
- [ ] **A4.6** Con Ana, abre "Necesito otro horario", escribe cuándo puede y envía. Dice "Pediste otro horario", y a Laura le sale lo que Ana escribió.
- [ ] **A4.7** Con Laura, en esa entrevista toca "Cambiar horario" y propón otro. Ana lo ve y lo puede confirmar.

### Mensajes

- [ ] **A4.8** Con Laura, mándale un mensaje a Ana en esa misma pantalla.
- [ ] **A4.9** Con Ana, el Inicio dice que la clínica le escribió y la pestaña "Postulaciones" tiene un 1. Ábrela: el mensaje está ahí y el 1 desaparece.
- [ ] **A4.10** Contesta con un teléfono, por ejemplo "Mi número es 55 1234 5678", en una postulación donde no haya confirmado entrevista, como "Auxiliar de enfermería". Se envía, y abajo avisa que el contacto se comparte al confirmar la entrevista.
- [ ] **A4.11** Retira esa postulación: el mensaje se queda para leerlo, pero ya no se puede escribir.

### De principio a fin

- [ ] **A4.12** Con Ana, postúlate a "Jefa o jefe de piso de enfermería". Con Laura: Vacantes → esa vacante → Postulantes → Ana → "Pasar a revisión" → "Agendar entrevista". Con Ana: confirma y escríbanse. Los avisos llegan también a <http://127.0.0.1:55324>.

### Lo demás

- [ ] **A4.13** Con Ana → Vacantes: salen 20 y al bajar aparecen las que siguen. Con los datos de prueba hay pocas; para verlo, corre esto en SQL Editor y recarga:

  ```sql
  insert into public.vacantes (organizacion_id, titulo, sector, descripcion, sueldo_min, sueldo_max, turno, contrato, prestaciones, municipio, estado, publicada_en)
  select organizacion_id, 'Prueba de lista ' || n, sector, descripcion, sueldo_min, sueldo_max, turno, contrato, prestaciones, municipio, 'publicada', now() - n * interval '1 minute'
  from public.vacantes, generate_series(1, 60) as n
  where id = 'e2000000-0000-4000-8000-000000000001';
  ```

- [ ] **A4.14** Al final del Inicio y de Mi CV está "Mi cuenta": contraseña, correos, descargar tus datos y borrar la cuenta. En el Inicio también está "Preguntas frecuentes".

## A5. Pagar y descargar el CV

Corre `supabase db reset` antes de empezar.

La pasarela y el servicio que hace el PDF todavía no existen: son de Curiel y esperan la cuenta de Luis. En tu Mac, una página de prueba hace de pasarela y **nadie cobra nada**. El PDF de prueba trae solo el texto de tu CV, sin diseño ni foto; el de verdad saldrá como la vista previa.

- [ ] **A5.1** Entra con Ana → Mi CV. El botón naranja dice "Descargar PDF · $49" y la vista previa lleva la marca de agua. Con Sofía (`nueva@`), que no tiene CV, ese botón no sale.
- [ ] **A5.2** Con Ana, toca el botón. Dice qué compra, que son 30 días, que si cambia su CV se paga otra vez y que postularse sigue siendo gratis.
- [ ] **A5.3** Toca "Pagar $49". En la página de prueba elige "La tarjeta no pasó": dice "El pago no pasó" y que no se hizo el cobro.
- [ ] **A5.4** Toca "Intentar otra vez" → "Pagar $49" → "Pagar en tienda: queda en proceso". Sale la colita con "Tu pago está en proceso" y no hay botón para descargar.
- [ ] **A5.5** Regresa a Mi CV: el botón dice "Ver mi pago en proceso". Tócalo, luego "Todavía no pago, regresar a pagar" y elige "El pago pasó". Dice "¡Listo!" y sale "Descargar PDF".
- [ ] **A5.6** Descárgalo y ábrelo. Se llama "CV Ana Prueba Lopez.pdf" y su texto se puede seleccionar.
- [ ] **A5.7** En esa pantalla está el comprobante, con folio, fecha y total. Toca "Guardar o imprimir comprobante": en la hoja sale solo el comprobante, sin menús.
- [ ] **A5.8** Ve a Mi CV: la vista previa ya no tiene marca de agua y dice hasta qué día puede descargar.
- [ ] **A5.9** En Editar → Diseño, elige Compacto y guarda. En Mi CV vuelve a costar $49 y regresa la marca de agua. Pon otra vez Moderno: sale pagado de nuevo.
- [ ] **A5.10** Al final de Mi CV, toca "Mis compras": están las dos, cada una con lo que pasó. La pagada se puede descargar aunque hayas cambiado tu CV.
- [ ] **A5.11** Para ver una vencida sin esperar 30 días, corre esto en SQL Editor y recarga la compra pagada. Dice hasta cuándo se podía y ya no deja descargar:

  ```sql
  update public.cv_compras
  set pagada_en = now() - interval '31 days', vigente_hasta = now() - interval '1 day'
  where estado = 'pagada';
  ```

- [ ] **A5.12** El precio no está en el código. Corre esto y recarga Mi CV: dice $59.

  ```sql
  insert into public.config (clave, valor, descripcion) values ('cv.precio_centavos', '5900', 'Prueba')
  on conflict (clave) do update set valor = excluded.valor;
  ```

- [ ] **A5.13** Con Ana → Mi cuenta → "Descargar mis datos": casi al final viene "Lo que compraste".

## A6. Privacidad y sin conexión

Corre `supabase db reset` antes de empezar. Abre a Ana y a Laura a la vez.

### Quién ve mi CV

- [ ] **A6.1** Con Ana → Mi CV → "Quién ve mi CV". Dice "Ninguna empresa vio tu CV esta semana".
- [ ] **A6.2** Con Laura → Talento, abre el CV de Ana. Recarga la pantalla de Ana: dice "1 empresa vio tu CV esta semana" y "No decimos cuáles". En Mi CV sale lo mismo.
- [ ] **A6.3** Con Ana, busca "clinica", sin acento. En Clínica Ficticia Santa Lucía toca "Ocultar": pasa a la lista "No te encuentran".
- [ ] **A6.4** Recarga el CV de Ana que tenía abierto Laura: ya no lo puede abrir. En Talento, Ana ya no sale. Nada le dice a Laura que la ocultaron.
- [ ] **A6.5** Con Laura, abre a Ana en la vacante "Enfermera o enfermero general" → Postulantes: ahí sí la ve, porque Ana se postuló.
- [ ] **A6.6** Con Ana, toca "Quitar". Recarga Talento con Laura: Ana regresa.
- [ ] **A6.7** Con Ana, apaga "Que las empresas me encuentren". Ya no le sale a ninguna empresa. Préndelo otra vez.
- [ ] **A6.8** Busca "panaderia": dice que no la encontró y qué puede hacer.

### ¿Sigues buscando?

La app pregunta a los 60 días sin entrar. La tarea que lo revisa cada día es de Curiel y todavía no existe; aquí la corres a mano, como si ya hubieran pasado 61 días.

- [ ] **A6.9** Corre esto en SQL Editor y recarga el Inicio de Ana. Arriba dice "¿Sigues buscando trabajo?". Toca "Sí, sigo buscando": se quita y nada cambia.

  ```sql
  delete from public.candidato_sigue_buscando;
  select * from public.preguntar_si_siguen_buscando(now() + interval '61 days');
  ```

- [ ] **A6.10** Córrelo otra vez, recarga el Inicio y toca "Ya no busco". Te lleva a "Quién ve mi CV" con la casilla apagada, y Laura ya no encuentra a Ana. No se borró nada. Préndela otra vez.
- [ ] **A6.11** Para ver qué pasa si no contesta en 14 días, corre esto y recarga el Inicio. Dice que las empresas ya no la encuentran. Toca "Sí, que me encuentren": a Laura le vuelve a salir. En la app real esto está apagado hasta que exista el correo.

  ```sql
  insert into public.config (clave, valor, descripcion) values ('busqueda.dias_para_ocultar', '14', 'Prueba')
  on conflict (clave) do update set valor = excluded.valor;
  delete from public.candidato_sigue_buscando;
  select * from public.preguntar_si_siguen_buscando(now() + interval '61 days');
  select * from public.preguntar_si_siguen_buscando(now() + interval '76 days');
  ```

- [ ] **A6.12** Oculta otra vez a la clínica. Luego Mi cuenta → "Descargar mis datos": al final vienen las empresas a las que les ocultaste tu CV y cuándo te preguntamos si sigues buscando.

### El CV sin conexión

- [ ] **A6.13** Con Ana → Mi CV → "Lo que buscas", cambia "Sobre ti" y un turno. No guardes: cierra la pestaña y vuelve a entrar a ese paso. Dice "Recuperé lo que escribiste" y ahí está todo.
- [ ] **A6.14** Ve a Mi CV: dice "Escribiste algo que no se guardó". Toca "Seguir donde me quedé" y luego "Descartar": regresa lo que ya tenías guardado y el aviso se quita.
- [ ] **A6.15** Cambia otra vez "Sobre ti". En las herramientas para desarrolladores de Chrome, pestaña Red (Network), cambia "Sin limitación" (No throttling) por "Sin conexión" (Offline). Toca "Guardar y seguir": dice "Todavía no se guarda" y no pierdes nada.
- [ ] **A6.16** Regresa a "Sin limitación" sin tocar nada más: se guarda solo y pasa a Diseño.
- [ ] **A6.17** En Experiencia, toca "Agregar otra experiencia", escribe un puesto y recarga la página. El formulario sale abierto, con lo que escribiste.
- [ ] **A6.18** Sin guardarlo, toca el botón de salir, arriba a la derecha. Entra otra vez con Ana → Experiencia: ya no está, para que no lo vea quien use el celular después.

Todavía no se guardan sin conexión la foto ni el diseño, ni la vacante que escribe una empresa (esa es de Juan Pablo).

## A7. La encuesta después de la entrevista

Corre `supabase db reset` antes de empezar.

La app pregunta un día después de la entrevista y otra vez a los 15 días. Para no esperar, aquí mueves la fecha de la entrevista de Ana.

- [ ] **A7.1** Corre esto en SQL Editor y abre el Inicio con Ana. Dice "¿Cómo te fue en tu entrevista con Clínica Ficticia Santa Lucía?". También sale al abrir esa postulación.

  ```sql
  update public.entrevistas set estado = 'confirmada', confirmada_en = now(), inicia_en = now() - interval '2 days'
  where postulacion_id in (select id from public.postulaciones where candidato_id = '11111111-1111-4111-8111-111111111111');
  ```

- [ ] **A7.2** Tócalo. Arriba dice que solo la ve el equipo de InariMex y que la empresa nunca sabe qué contestó. Con "Yo no fui" no pregunta más. Toca "Sí": salen otras cinco.
- [ ] **A7.3** Toca "Enviar" sin contestar todas: no se manda y te lleva a la que falta.
- [ ] **A7.4** Contesta que todo salió bien y envía. Dice "¡Gracias por contarnos!" y el aviso ya no sale en el Inicio. No se puede contestar dos veces.
- [ ] **A7.5** Corre esto para que hayan pasado 16 días y recarga el Inicio. Dice "¿Clínica Ficticia Santa Lucía te dio una respuesta?". Es una sola pregunta: contesta "No" y envía.

  ```sql
  update public.entrevistas set inicia_en = now() - interval '16 days'
  where postulacion_id in (select id from public.postulaciones where candidato_id = '11111111-1111-4111-8111-111111111111');
  ```

- [ ] **A7.6** Ahora con algo grave. Corre esto, abre otra vez la encuesta y contesta "Sí" a si le pidieron dinero y "No" a si se sintió segura. Al enviar dice que el equipo lo va a revisar, que la empresa no sabe que fue ella, y da el 911 y la Línea Nacional contra la Trata.

  ```sql
  delete from public.encuestas_entrevista;
  update public.entrevistas set inicia_en = now() - interval '2 days'
  where postulacion_id in (select id from public.postulaciones where candidato_id = '11111111-1111-4111-8111-111111111111');
  ```

- [ ] **A7.7** Con Laura, abre a Ana en "Enfermera o enfermero general" y entra a Seguridad: en ningún lado sale lo que Ana contestó.
- [ ] **A7.8** Entra con `admin@prueba.test`. En "Por revisar" está arriba "Reporte de peligro". Ábrelo: dice lo que Ana contestó en la encuesta. Nada se pausó solo; eso lo decide Luis.
- [ ] **A7.9** Los resultados por empresa todavía no tienen pantalla: es del panel de Curiel. Para verlos, corre esto en SQL Editor. Son cantidades, sin decir quién contestó:

  ```sql
  select * from privado.resultados_de_encuesta();
  ```

- [ ] **A7.10** Con Ana → Mi cuenta → "Descargar mis datos": al final viene "Lo que contestaste después de tus entrevistas".

Todavía no llega un correo que invite a contestarla; es de Curiel. Hoy la ve quien abre la app.

## Lo que sigue por decidir

Hoy la app hace lo de la izquierda. Si quieres otra cosa, dilo antes del lanzamiento.

| Hoy | Lo que falta decidir | Con quién |
|---|---|---|
| La empresa ve el celular y el correo cuando el candidato confirma la entrevista | Luis pidió que sea desde que la empresa invita (plan, sección 4) | Tú y Juan Pablo; luego avisarle a Luis |
| El CV lleva foto | Si se quita (D-050) | Luis |
| Descargar el CV cuesta $49 desde la primera vez | Si la primera descarga es gratis (P-01) y qué pasa con quien se pre-registró (RN-12) | Luis |
| Quien fue contratado también paga. La opción de regalarle una descarga ya está, apagada | Si se la regalamos | Luis |
| Un pago hecho no se devuelve desde la app | Reembolsos (P-15) | Luis |
| Si en la encuesta dicen que pidieron dinero o que no sintieron seguridad, a Luis le llega como reporte de peligro. No pausa nada | Si ese nivel está bien, por si algún día la pausa es automática | Luis y Curiel |
| La encuesta se puede contestar durante 30 días | Si ese tiempo está bien | Tú |
| A quien no contesta "¿Sigues buscando?" no se le oculta: está apagado hasta que exista el correo | Si se le oculta y a los cuántos días; la propuesta es 14 | Tú y Curiel |
| Los campos por sector (guardias, área, materias) se guardan, pero no cuentan en el porcentaje | Cuánto deben pesar | Tú y Curiel |
| Las escuelas publican sueldo al mes | Si también habrá pago por hora clase, en la vacante y en el CV | Tú y Juan Pablo |
| El domicilio de la vacante siempre se ve, aunque la empresa no marque "Mostrar la dirección" | Si se quita esa casilla o se respeta | Juan Pablo |
| Buscar talento por palabra es lento con muchos perfiles: hasta 6 segundos con 50,000 (D-157) | Si le das el visto bueno al arreglo de Curiel, que agrega una columna a tu tabla del CV | Tú y Juan Pablo |
| La nota que la empresa deja al mover el proceso se ve, pero no dice "Mensaje nuevo"; de cada cambio avisa la campana | Si así te gusta | Tú |

## En qué orden se fusionan los PR

Van uno encima de otro, así que **el orden importa: del 148 al 164, de menor a mayor**. El 117 (video) va aparte y conviene al final.

1. Abre el PR y revisa que arriba diga que va hacia `main`. Si dice otra rama, no lo fusiones todavía.
2. Si está en borrador, toca "Ready for review".
3. Espera el CI en verde y la aprobación de la tabla.
4. Usa **"Create a merge commit"**, como han hecho hasta ahora. Con "Squash and merge" todos los que siguen chocarían.
5. Toca "Delete branch". GitHub cambia el siguiente PR hacia `main` él solo.

Lo comprobé el 28 de diciembre: en ese orden, con `main` como está, ninguno choca. Si Curiel fusiona antes sus PR 144 a 147, chocan solo en `DECISIONES.md`. El 117 choca al final en un renglón de `candidato/index.ts`; ya está resuelto en `a/revision-parte-a`. En cualquiera de los dos casos, pídele a Claude que lo ponga al día.

| PR | Qué trae | Quién aprueba, además del CI |
|---|---|---|
| 148 | A4 · Abrir una vacante por su id | Uno de los otros dos |
| 149 | A4 · Todas las vacantes, con páginas | Curiel y Juan Pablo (base de datos) |
| 150 | A4 · Entrevistas | Curiel y Juan Pablo (base de datos) |
| 151 | A4 · Mensajes | Uno de los otros dos |
| 152 | A4 · Accesibilidad y Mi cuenta | Curiel (preguntas frecuentes) |
| 153 | A5 · La base para comprar el CV | Curiel y Juan Pablo (base de datos) |
| 154 | A5 · Pagar y descargar el CV | Uno de los otros dos |
| 155 | A5 · Tus compras en "Descargar mis datos" | Curiel (es su función) y Juan Pablo |
| 156 | A6 · La base para la privacidad | Curiel y Juan Pablo (base de datos) |
| 157 | A6 · La base de talentos respeta a quien se oculta | Juan Pablo (son sus funciones) y Curiel |
| 158 | A6 · Quién ve mi CV | Curiel (esquemas) |
| 159 | A6 · Privacidad en "Descargar mis datos" | Curiel (es su función) y Juan Pablo |
| 160 | A6 · CV sin conexión | Uno de los otros dos |
| 161 | A7 · La base para la encuesta | Curiel y Juan Pablo (base de datos; escribe en los reportes de Curiel) |
| 162 | A7 · La encuesta | Curiel (esquemas) |
| 163 | A7 · La encuesta en "Descargar mis datos" | Curiel (es su función) y Juan Pablo |
| 164 | Esta guía y el plan al día | Uno de los otros dos |
| 117 | A3 · Video de la postulación | Curiel. Antes, grabar uno en iPhone y otro en Android |

`a/revision-parte-a` nunca se fusiona: es solo para que revises todo junto.

## Lo que espera a Curiel y a Juan Pablo

El detalle está en `DECISIONES.md`, sección 4.

**Curiel**

- La pasarela y el servicio que hace el PDF. Primero Luis abre la cuenta (P-13). Mientras, en internet Mi CV dice "Muy pronto".
- Contratar el servicio de video. Mientras, en internet la vacante que pide video dice "muy pronto".
- La tarea diaria y el correo de "¿Sigues buscando?".
- En el panel, la pantalla con los resultados de la encuesta; y el correo que invita a contestarla.
- Que se puedan agregar detalles y fotos a un reporte que abrió la encuesta.
- El catálogo de códigos postales, para calcular la distancia en kilómetros.

**Juan Pablo**

- Invitar directo a entrevista y las 3 plantillas al descartar (plan, sección 5).
- El borrador de la vacante sin conexión.
- La función para enseñarle al candidato si la empresa suele responder.
- Avisar a las empresas, desde el registro, que después de cada entrevista le preguntamos al candidato cómo le fue.

## Lo que no se programó de la parte A

| Qué | Por qué |
|---|---|
| Distancia en kilómetros | Espera el catálogo de Curiel; hoy se compara por municipio |
| "Responde a la mayoría de las postulaciones" en el perfil de la empresa | Espera la función de Juan Pablo |
| Que los campos por sector cuenten en el porcentaje | Falta decidir cuánto pesan |
| Pago por hora clase | Falta decidirlo con Juan Pablo |
| Que la empresa y los candidatos vean los resultados de la encuesta | Es para después de febrero, con 5 y 10 respuestas |
| Limitar cuántas invitaciones recibe un candidato, y guardar el CV en el servidor al salir de cada campo | Están en los requerimientos, pero no en el plan de la parte A |
| Apartado para personas con discapacidad | Luis lo dejó para después del lanzamiento |
| Los errores que salgan en la beta | La beta empieza el 1 de febrero |

---

**Para quien programe los cambios:** cada fase se corrige en su propia rama y después se juntan hacia arriba, hasta `a/revision-parte-a`. Comprueba cada paso con los datos de `supabase db reset` y actualiza esta guía si cambia lo que se ve.
