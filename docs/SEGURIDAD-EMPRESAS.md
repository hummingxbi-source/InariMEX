# Empresas confiables: verificación, reportes y calificaciones

**Estado:** decidido por Juan Pablo (B) el 16 de diciembre de 2026. **Falta que Luis lo apruebe** y que Emmanuel (A) y Curiel (C) revisen lo que les toca.
**Origen:** en la junta del 15 de diciembre, Luis pidió que el RFC sea obligatorio para las empresas, como filtro contra quien use una vacante falsa para hacer daño.
**Segunda ronda:** misma fecha, con las respuestas de Juan Pablo sobre edad, reportes, INE, tiempos y calificaciones.
**Decisiones relacionadas:** D-038 a D-044 en [`DECISIONES.md`](DECISIONES.md).

Cómo leer este documento:

- **Decidido:** lo dijo Juan Pablo o Luis. Se construye así, salvo que Luis pida un cambio.
- **Propuesta:** detalle que falta confirmar. No se programa hasta que alguien lo apruebe.

---

## 1. Para aprobar en la junta con Luis

| # | Decisión | Estado |
|---|---|---|
| 1 | **RFC obligatorio por ahora.** Luis elige entre mantenerlo y ayudar a sacarlo (recomendado), aceptar otros documentos o quitarlo. Opciones en la sección 2. | Por decidir |
| 2 | **Luis revisa** las empresas y los reportes desde su panel de administrador. | Por aprobar |
| 3 | **A la empresa se le dice cuánto tarda la revisión:** "hasta 1 día hábil". Meta de Luis: 4 horas hábiles. | Aprobado por Juan Pablo; por aprobar |
| 4 | **Sin agencias que reclutan para terceros** en el lanzamiento. | Por aprobar |
| 5 | **Sin entrevistas en casas particulares.** Solo en un domicilio de la empresa, por llamada o por videollamada. | Por aprobar |
| 6 | **La persona que registra demuestra que trabaja ahí:** correo de la empresa, INE o llamada. La INE se borra al terminar la revisión. | Por aprobar |
| 7 | **Un reporte grave pausa de inmediato,** y Luis decide qué pasa con cada uno. | Por aprobar |
| 8 | **Encuesta después de la entrevista desde febrero,** sin publicar calificaciones hasta tener suficientes (sección 5). | Aprobado por Juan Pablo; por aprobar |
| 9 | **No se pide edad.** La app le explica a la empresa por qué y le sugiere preguntar por la capacidad (sección 6). | Aprobado por Juan Pablo; por aprobar |
| 10 | **Trámite de la STPS** (sección 7). Lo hace Luis, porque él opera la plataforma. | El equipo lo platica y decide si le pregunta a Luis, lo antes posible |
| 11 | **Sueldo mínimo, sucursales, pausa de vacantes y recorrido de talento.** Están en [`EMPRESA-SUCURSALES-Y-TALENTO.md`](EMPRESA-SUCURSALES-Y-TALENTO.md). | Por aprobar |
| 12 | **Quién cubre a Luis** cuando no pueda revisar (vacaciones, fines de semana). | Por decidir |

---

## 2. Verificación de la empresa

### RN-27 Nadie publica sin estar verificado (decidido)
Mientras la revisan, la empresa puede entrar, llenar su perfil y preparar su vacante. La vacante se publica hasta que la empresa está verificada. Sustituye la parte de RN-20 que solo revisaba la primera vacante.

### RF-95 Datos de verificación (M, decidido)
Se piden en el primer ingreso, después del perfil (D-021), en pantallas cortas (D-066):

- RFC, razón social y código postal fiscal.
- Constancia de Situación Fiscal (PDF o foto).
- Domicilio donde se hacen las entrevistas (puede haber varios).

Criterios de aceptación:

- El RFC es obligatorio, se valida su formato y **sirve para una sola organización**. Una organización puede registrar varios RFC (D-045).
- Son datos privados: los ven la propia empresa y el administrador, nunca el candidato. Van en su propia tabla, no en `empresas` (D-018).
- Si algo no coincide, el mensaje dice qué corregir, sin perder lo capturado.

### RF-96 La persona trabaja ahí (M, decidido; el orden es propuesta)
**¿Y quien no tiene RFC?** Por ahora no entra. Lo decide Luis el 11 de enero, con estas opciones:

| Opción | A favor | En contra |
|---|---|---|
| **A. RFC obligatorio, con ayuda para sacarlo (recomendada)** | Mantiene el filtro. Una persona física puede tramitarlo gratis y en línea con su CURP | Alguien puede abandonar el registro |
| B. "No cuento con RFC" y comprobar con INE, foto del local, comprobante de domicilio y permiso municipal | Entran más negocios | Más documentos personales que cuidar, más trabajo para Luis y papeles fáciles de falsificar |
| C. Quitar el requisito | Más registros | Se pierde el filtro que Luis pidió |

Con la opción A, la pantalla tiene un enlace "Todavía no tengo RFC" que explica cómo sacarlo en el SAT y **guarda el avance** para volver después.

Por qué no se recomienda B: quien contrata personal debe registrarse como patrón en el IMSS. Un negocio que ni siquiera tiene RFC difícilmente dará seguro social, y eso es justo lo que el candidato espera. Si Luis elige B, que sea con una sola vacante a la vez, revisión a mano siempre y sin recorrer talento.

El dato en contra: según los Censos Económicos 2019, más del 71% de los establecimientos restauranteros son informales. El RFC deja fuera a una parte grande de ese sector.

El RFC prueba que la empresa existe, pero no que quien se registra trabaja ahí: viene en cualquier factura. Por eso se comprueba aparte, de lo más fácil a lo más pesado:

1. **Correo de la empresa.** Si el dominio es el de su sitio web, se confirma con un código. No cuentan Gmail, Outlook ni similares.
2. **INE por los dos lados,** si no tiene correo de la empresa. La app la pide sola en ese caso. **Sin selfie ni reconocimiento facial:** los datos biométricos piden consentimiento expreso y por escrito, y en julio de 2026 la autoridad multó con 42.8 millones de pesos a la Federación Mexicana de Futbol por ese tema.
3. **Llamada de Luis** al teléfono público de la empresa (el de su sitio o de Google Maps, no el que escribió al registrarse). Solo si queda duda después de 1 y 2.

**La INE no se conserva (decidido).** Se guarda el resultado (quién revisó, cuándo y qué decidió) y la imagen se borra al terminar la revisión. El motivo es el riesgo, no el espacio: una filtración de identificaciones afecta a personas reales.

**Se le dice a la persona (decidido),** junto al botón de subirla: "Solo la usamos para confirmar que trabajas en la empresa. La borramos al terminar la revisión." También va en el Aviso de privacidad.

### RF-97 Revisión en el panel de administrador (M, decidido; tiempos por aprobar)
- Cola con las empresas pendientes, de la más antigua a la más nueva, con sus datos y documentos en una pantalla.
- Cada solicitud muestra qué ya se comprobó solo (formato del RFC, RFC no repetido, correo de la empresa) y qué falta.
- Botones: **Aprobar**, **Pedir corrección** (con mensaje), **Pedir INE** (si el correo no lo convence), **Anotar llamada** (a qué número, con quién habló y resultado) y **Rechazar** (con motivo). Todo queda en la bitácora.
- Con correo de la empresa confirmado, lo normal es aprobar sin INE ni llamada. La llamada es el último recurso.
- Validar el RFC contra el SAT y la lista del artículo 69-B. Al inicio se puede hacer a mano en el portal del SAT; después, con un proveedor detrás de una interfaz propia.
- **Tiempo que ve la empresa (decidido):** "Revisamos tu empresa en hasta 1 día hábil. Te avisamos por correo."
- **Meta interna (decidida):** 4 horas hábiles, la que ya pedía RN-20, con aviso a Luis si una solicitud se acerca al límite.

### RF-98 Vigilancia después de aprobar (M)
Verificar una vez no basta. Vuelve a revisión:

- la **empresa**, si cambia RFC, razón social o un domicilio de entrevista;
- la **vacante publicada**, si cambia el puesto, el sueldo, el domicilio o la descripción (propuesta: se sigue viendo la versión anterior mientras se aprueba la nueva);
- cualquier vacante con señales de riesgo. La lista de señales vive en `config` y **no se publica en el repo**.

Suspender a una empresa debe cortar todo a la vez: sus vacantes dejan de verse, no recibe postulaciones y deja de ver los CV.

---

## 3. Entrevistas seguras

### RN-28 Dónde se puede citar (decidido)
Presencial solo en un domicilio registrado y revisado de la empresa. Nunca en una casa particular. También se permite llamada o videollamada.

### RF-99 Cuidado del candidato (M, propuesta, con A)
- La entrevista muestra empresa verificada, domicilio, hora y nombre de quien lo recibe.
- Botón **"Compartir con alguien de confianza"**, que manda esos datos por el medio que el candidato elija.
- Recordatorio corto: InariMex y las empresas nunca cobran por una entrevista ni retienen documentos originales.
- Acceso visible a "Reportar" y a la Línea Nacional contra la Trata: 800 5533 000.

---

## 4. Reportes

### RF-100 Reportar sin castigar a empresas inocentes (M)
**Decidido:** un reporte grave pausa de inmediato. También hay que evitar que alguien reporte por enojo, por ejemplo porque no lo contrataron.

No hay forma de impedir al 100% los reportes falsos. Lo que hacen las plataformas grandes es reducir el daño:

| Plataforma | Qué hace |
|---|---|
| Uber | No toma en cuenta reportes de quienes abusan del sistema, hay revisión humana y un centro para apelar |
| Airbnb | Permite disputar reseñas hechas por represalia, con evidencia |
| Unión Europea (Ley de Servicios Digitales, art. 23) | Tras un aviso, se deja de procesar por un tiempo a quien manda seguido reportes claramente infundados |

**Luis ve todos los reportes y decide cada uno (decidido).** En su panel aparecen por gravedad, con lo que contó el candidato, la respuesta de la empresa y su historial. Sus opciones: descartar, pedir más información, advertir a la empresa, cerrar la vacante, suspender a la empresa o reactivarla. La app solo hace sola una cosa: la pausa inmediata.

**Cómo se protege a la empresa (aprobado por Juan Pablo, falta Luis):**

1. **Motivos cerrados.** El candidato elige qué pasó. "No me contrataron" no es un motivo de reporte. "No me contestaron" tampoco: se atiende con el recordatorio a la empresa (sección 8, tema 10).
2. **La pausa depende de la gravedad.**

   | Nivel | Ejemplos | Qué pasa al instante |
   |---|---|---|
   | **Peligro** | Amenazas, acoso, sospecha de trata, lo citaron en otro lugar | Se pausa **toda la empresa** |
   | **Engaño** | Le pidieron dinero, el puesto no era el anunciado, lo hicieron trabajar sin pago | Se pausa **esa vacante** |
   | **Otro** | Mal trato, datos equivocados | No se pausa, entra a la cola |

   Dos reportes de engaño de personas distintas pausan toda la empresa. Si la empresa tiene sucursales, un reporte de peligro pausa primero esa sucursal (decidido, ver `EMPRESA-SUCURSALES-Y-TALENTO.md`, sección 1).
3. **Solo quien tuvo contacto.** Para reportar una entrevista o un trato hay que haberse postulado a esa empresa. Una vacante sospechosa la puede reportar cualquier persona con cuenta.
4. **Contar los hechos.** Se pide qué pasó y cuándo. La evidencia es opcional: nunca se frena un reporte de peligro por no traerla.
5. **La pausa no acusa.** Los candidatos ven "No disponible por ahora". Quien tiene entrevista agendada recibe aviso de que está en pausa y de no acudir hasta que se confirme.
6. **La empresa se defiende.** Recibe el motivo, **sin saber quién reportó**, y puede responder con evidencia.
7. **Decide una persona.** Luis resuelve en máximo 24 horas los de peligro (por aprobar, incluye fines de semana). Si la empresa no hizo nada, se reactiva y **recupera los días que estuvo en pausa**.
8. **Quien abusa pierde efecto, no voz.** Tras un aviso, los reportes de quien miente de forma comprobada ya no pausan en automático, pero se siguen leyendo. Un reporte de buena fe que no se pudo comprobar **nunca** se castiga.

---

## 5. Encuesta y calificaciones

### RF-101 Encuesta después de la entrevista (M)
**Decidido por Juan Pablo (16 dic):** en febrero hay encuesta y solo la ve Luis. Las calificaciones se publican después. **Solo contesta quien tuvo una entrevista**, no cualquier persona como en Google Maps.

**Por qué en dos etapas.** La meta del piloto es de 3 empresas y 50 candidatos en tres meses. Con tan pocas respuestas, una sola persona enojada cambia el resultado.

| Etapa | Quién ve los resultados |
|---|---|
| **1. Febrero** | Solo Luis |
| **2. La empresa tiene 5 respuestas** | También la empresa, en privado y sin nombres ni fechas |
| **3. La empresa tiene 10 respuestas** y Luis lo enciende | También los candidatos |

**Preguntas al candidato** (decidido; un día después de la entrevista, menos de un minuto):

| # | Pregunta | Respuestas | ¿Cuenta para el resultado público? |
|---|---|---|---|
| 1 | ¿Se hizo la entrevista? | Sí / La empresa no llegó / Yo no fui | Sí, si la empresa faltó |
| 2 | ¿Fue en el lugar o por el medio acordado? | Sí / No | Un "no" le avisa a Luis |
| 3 | ¿El puesto y el sueldo eran como se anunciaron? | Sí / Cambió algo / No | Sí |
| 4 | ¿Te trataron con respeto? | Sí / Más o menos / No | Sí |
| 5 | ¿Te pidieron dinero o quedarse con tus documentos? | No / Sí | Un "sí" abre un reporte |
| 6 | ¿Te sentiste seguro? | Sí / No | Un "no" abre un reporte |

Quince días después se hace una más: **¿Te dieron una respuesta?** (Sí / No). También cuenta.

**La empresa no califica al candidato (decidido, 16 dic).** La ley prohíbe las listas negras de trabajadores (LFT, art. 133, fracción IX), así que esa opinión no se podría compartir con nadie y no tendría utilidad. Solo queda marcar "No se presentó" dentro de ese proceso, y reportar una falta grave.

**Cómo se calcula.** Lo hace la app sola, con las respuestas de los últimos 12 meses. **Se muestran frases y no estrellas (decidido):**

> Según 24 personas entrevistadas
> 9 de cada 10 dicen que el puesto era como se anunció
> 8 de cada 10 recibieron respuesta

Una empresa puede mejorar ese dato cambiando algo concreto. Con "3.4 estrellas" no sabe qué arreglar.

**Para que ninguna empresa se sorprenda (propuesta):**

1. Se avisa desde el registro y en los términos: "Después de cada entrevista le preguntamos al candidato cómo le fue".
2. La empresa ve sus resultados en privado antes que nadie.
3. Se le avisa 30 días antes de hacerlos públicos.
4. Puede responder y pedir que se revise una respuesta que crea falsa. Luis decide.
5. Sin respuestas suficientes dice "Aún no hay suficientes respuestas", que no es una mala nota.
6. Pagar un plan mayor **no** mejora ni esconde el resultado.

**Reglas que limitan el resentimiento:** una respuesta por persona y por proceso, preguntas de hechos y sin comentarios abiertos. La empresa nunca ve quién contestó qué.

---

## 6. Preguntas de descarte

### RF-102 Reglas (M, completa RN-15)
Ya estaba definido: hasta 5 por vacante, de Sí o No, con respuesta esperada y sin rechazo automático.

| Regla | Estado |
|---|---|
| No se pueden cambiar cuando la vacante ya tiene postulantes | Decidido |
| Al candidato no se le dice que no cumplió, y el dato no se manda a su navegador | Decidido |
| Se sugieren preguntas por sector | Propuesta |
| La app avisa y explica cuando una pregunta no se puede hacer | Decidido, falta Luis |

### Edad, experiencia y embarazo
**La experiencia sí se puede pedir.** **La edad no,** aunque el puesto sea activo: el artículo 133, fracción I, de la Ley Federal del Trabajo prohíbe negarse a contratar por edad, género, estado civil o condiciones de salud, entre otros. El artículo 3 permite distinciones basadas en las *calificaciones particulares* que exige el trabajo, es decir, en lo que la persona debe poder hacer.

**Sigue vigente RN-19**: no se pide edad. La salida es preguntar por la capacidad:

| En vez de | Preguntar |
|---|---|
| "¿Tienes menos de 30 años?" | "¿Puedes estar de pie durante un turno de 8 horas?" |
| "Buscamos gente joven" | "¿Puedes cargar cajas de hasta 20 kg?" |
| "Maestro de más de 40" | "¿Tienes al menos 5 años dando clases de esta materia?" |
| "¿Estás embarazada?" | No se pregunta |

### Cómo se detecta, sin inteligencia artificial
No hace falta un modelo ni que Luis lea cada pregunta. Son tres filtros:

1. **Explicación siempre visible,** arriba de las preguntas: "Por ley no puedes pedir edad, sexo, estado civil ni embarazo. Sí puedes preguntar si la persona puede hacer el trabajo."
2. **Lista de palabras,** que se compara con el texto sin importar mayúsculas ni acentos ("edad", "años cumplidos", "embarazada", "soltera", "buena presentación"). No cuesta nada por uso. Si encuentra una, explica el motivo ahí mismo y sugiere otra redacción.
3. **Revisión de Luis solo para lo dudoso.** Si la empresa deja la pregunta, la vacante va a revisión con esa frase marcada. Las demás se publican sin esperar.

**Por qué avisa y no bloquea:** la lista se equivoca. "Cuidar a personas de la tercera edad" y "3 años de experiencia" son válidas. También se le pueden escapar frases, y para eso el candidato puede reportar una pregunta discriminatoria. La lista se edita en el panel (RF-55).

---

## 7. Trámite ante la STPS

**Qué es.** El Reglamento de Agencias de Colocación de Trabajadores pide autorización y registro a quien cobra por conectar a personas con empleos. Su artículo 14 incluye a quienes usan medios electrónicos cuyo objeto principal sea reclutar o localizar vacantes para terceros.

**¿Aplica a InariMex?** No está claro, y hay que separar dos cosas:

- **La plataforma (publicar vacantes y ver CV): dudoso.** OCC, Computrabajo e Indeed no aparecen en el registro de marzo de 2024, ni por marca ni, en el caso de OCC, por su razón social. OCC declara en sus términos que no es agencia de colocación: solo renta un espacio para que las empresas publiquen.
- **El headhunting: más probable.** Ahí Luis busca, elige y presenta a la persona, y cobra por eso. Es lo que hacen Adecco y Randstad, que sí están registradas.

No estar en la lista no demuestra que OCC esté exenta, solo que no está registrada. **Lo confirma la STPS o un abogado.** El equipo lo platica y decide si le pregunta a Luis (Juan Pablo, 16 dic).

**Pase lo que pase,** los términos de InariMex deben decir qué es y qué no es la plataforma, como hace OCC.

| Punto | Dato |
|---|---|
| Quién lo hace | Luis, porque él opera la plataforma y cobra a las empresas |
| Qué se presenta | Formato AC-9 e identificación oficial (desde junio de 2026 ya no piden RFC ni comprobante de domicilio) |
| Cuánto tarda | 10 días hábiles (antes eran 15) |
| Costo | No encontramos ningún pago; confirmarlo |
| Vigencia | 5 años |
| Después | Informar a la STPS cada cierto tiempo, poner el número de registro en la publicidad y aprobar la tarifa que se cobra a las empresas |

**Qué preguntar:**

1. ¿Una plataforma en línea que cobra suscripción a empresas necesita la autorización? ¿Y el headhunting?
2. ¿Qué se le puede cobrar a un candidato? El servicio de colocación debe ser gratuito para el trabajador.
3. ¿La suscripción mensual cuenta como tarifa que la STPS deba aprobar? Entonces hay que tener los precios antes de tramitar.

---

## 8. Otros temas que hay que cuidar

Salieron al revisar la ley y el flujo completo. Las recomendaciones son propuesta hasta que alguien las apruebe.

### Por ley

| # | Tema | Recomendación | Decide |
|---|---|---|---|
| 1 | **Sueldo menor al mínimo.** Desde el 1 de enero de 2027 el mínimo general es de $10,588.65 al mes. El formulario acepta desde $1,000. | Agregar "tiempo completo o medio tiempo". En tiempo completo, no aceptar menos del mínimo y explicarlo. **Decidido.** Detalle en RF-106. | B |
| 2 | **Jornada.** El máximo baja a 46 horas por semana en 2027 y sigue bajando hasta 40 en 2030. | Pedir horas por semana y avisar si se pasa. El límite vive en `config`. | B |
| 3 | **Renovación de la suscripción.** La Ley de Protección al Consumidor pide avisar 5 días naturales antes y poder cancelar de inmediato. NT-14 decía 3 días. | Avisar 5 días antes y cancelar con un botón. Confirmar si aplica cuando el cliente es una empresa; cumplirlo de todos modos. | B y C |
| 4 | **Carta de antecedentes no penales.** La Suprema Corte la ha considerado discriminatoria como requisito general, con excepciones. Las escuelas la van a querer pedir. | Incluirla en la lista de palabras y preguntar al abogado por las escuelas. | Luis |

### De operación

| # | Tema | Recomendación | Decide |
|---|---|---|---|
| 5 | **Cadenas con varias sucursales y un solo RFC.** Si cada RFC es una cuenta, todos compartirían contraseña. | Una empresa con sucursales y usuarios. **Decidido.** Detalle en RF-103 y RF-104. | B |
| 6 | **Beneficio de lanzamiento.** Las 50 empresas pre-registradas lo pierden si no publican en 14 días, y ahora antes deben verificarse. Además, en el pre-registro no se les pidió RFC. | Abrirles la verificación desde el 1 de febrero, avisarles del RFC y contar la fecha en que enviaron sus datos. | Luis |
| 7 | **Prueba gratis de 14 días.** Si corre desde el registro, se gasta mientras esperan revisión. | Que empiece cuando la empresa queda verificada. | Luis |
| 8 | **Qué promete "Empresa verificada".** Si se promete seguridad total y algo pasa, es un problema legal. | Explicar qué se revisó. Nunca decir "100% segura". | Luis y abogado |
| 9 | **Cuánto tiempo conserva la empresa los CV.** | Hasta 90 días después de cerrar la vacante, igual que el video. Sin descarga masiva. | A, B y C |
| 10 | **Vacantes sin atender.** | Recordatorio a los 7 días sin abrir postulaciones y pausa de **esa vacante** a los 14. La empresa y sus demás vacantes siguen activas, y la pausada se reactiva con un botón. **Decidido.** | B |
| 11 | **Persona que deja la empresa** y conserva el acceso. | El dueño quita usuarios. Si se va el dueño, Luis verifica al nuevo. | B y C |
| 12 | **Borrar la cuenta con un reporte abierto.** Se perdería la evidencia. | Conservar lo mínimo del caso mientras esté abierto y decirlo en el Aviso de privacidad. | C y abogado |
| 13 | **Si una fiscalía pide información.** | Definir quién responde y qué se entrega, antes del lanzamiento. | Luis y abogado |
| 14 | **Candidatos que se portan mal** con una empresa. | La empresa también puede reportar, con las mismas reglas. | A y B |

---

## 9. A quién le toca

| Parte | Qué |
|---|---|
| **B · Juan Pablo** | Datos de verificación, estado de la empresa, vacante en espera, domicilios, preguntas de descarte, entrevistas, registro con sucursales, campos por sector |
| **A · Emmanuel** | Contestar el descarte, compartir entrevista, reportar, calificar desde el candidato, mostrar empresa verificada |
| **C · Curiel** | Cola de revisión y de reportes en el panel, suspensión completa, documentos privados, tabla `reportes`, correos, validación con el SAT |

**Orden para B:** primero el diseño de todas las pantallas de empresa (Juan Pablo, aparte). Después preguntas de descarte, datos de verificación, entrevistas con domicilio y encuesta. Todo antes del congelamiento del 5 de febrero.

---

## 10. Fuentes
Consultadas el 16 de diciembre de 2026. Esto no es asesoría legal: lo confirma el abogado de Luis.

- OCC, registro de reclutadores (pide RFC igual al de la constancia): https://www.occ.com.mx/empresas/inicia-sesion/crear-cuenta
- OCC, un RFC por cuenta: https://supportcenter.occ.com.mx/hc/es/articles/41245631268881-Completa-tus-datos-fiscales
- Indeed, verificación antes de publicar: https://uk.indeed.com/help/employers/articles/verification-center-document-verification-requests
- Uber, protección contra acusaciones falsas: https://www.uber.com/do/en/drive/driver-app/deactivation-review/
- Airbnb, reseñas por represalia: https://www.airbnb.ca/help/article/548/
- Ley de Servicios Digitales, artículo 23: https://prighter.com/resources/laws/dsa/articles/article-23
- Artículo 133 de la LFT, resumen: https://idconline.mx/laboral/2021/06/08/que-les-esta-prohibido-a-los-patrones
- Ley Federal del Trabajo: https://www.diputados.gob.mx/LeyesBiblio/pdf/LFT.pdf
- Reglamento de Agencias de Colocación de Trabajadores (texto con reforma de 2014): https://tabasco.gob.mx/leyes/federales/reglamento/pdf/1384
- Línea Nacional contra la Trata: https://forbes.com.mx/?p=1393916
- STPS, acuerdo de simplificación 2026 (requisitos y plazo de 10 días): https://sidof.segob.gob.mx/notas/docFuente/5790015
- STPS, resumen del acuerdo y plazos: https://www.taxtodaymexico.com/stps-agiliza-registro-de-agencias-de-colocacion-y-servicios-especializados/
- STPS, guía de la autorización (vigencia y obligaciones; texto anterior a 2026): https://www.stps.gob.mx/bp/secciones/conoce/areas_atencion/areas_atencion/servicio_empleo/archivos/lenguajeciudadanolucro.pdf
- Reglamento de Agencias, artículos 2, 5, 14 y 33: https://www.diputados.gob.mx/LeyesBiblio/regla/n261.pdf
- Registro de agencias, marzo de 2024: https://www.gob.mx/cms/uploads/attachment/file/906407/REGISTRO_CENTRAL_AGENCIAS_COLOCACIO_N_MARZO_2024.pdf
- Salario mínimo 2027: https://basham.com.mx/gobierno-anuncia-el-incremento-al-salario-minimo-2027/
- Jornada de 46 horas en 2027: https://www.elcontribuyente.mx/2026/11/jornada-de-46-horas-en-2027-que-cambia-y-que-no-para-tu-empresa/
- Suscripciones, aviso de 5 días: https://sidof.segob.gob.mx/notas/docFuente/5775999
- Multa por datos biométricos: https://www.bakermckenzie.com/en/insight/publications/2026/07/mexico-record-usd-2-14-million-fine-for-biometric-data-processing
- Antecedentes no penales, criterio de la Corte: https://idconline.mx/laboral/2020/02/25/inconstitucional-pedir-cartas-de-antecedentes-no-penales-para-contratar
- SAT, inscripción de persona física con CURP: https://www.sat.gob.mx/gobmx/Paginas/ficha_3_cff.html
- Trámite del RFC gratuito y en línea: https://news.culturacolectiva.com/noticias/mexico/como-sacar-rfc-por-primera-vez-curp-sin-cita/amp/
- Obligación de registrarse como patrón: https://runahr.com/mx/recursos/nomina/tarjeta-patronal-imss/
- Informalidad en restaurantes (Censos Económicos 2019): https://www.razon.com.mx/mexico/71-establecimientos-restauranteros-son-informales-mexico-401509
