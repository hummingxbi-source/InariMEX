# Empresas confiables: verificación, reportes y calificaciones

**Estado:** decidido por Juan Pablo (B) el 16 de diciembre de 2026. **Falta que Luis lo apruebe** y que Emmanuel (A) y Curiel (C) revisen lo que les toca.
**Origen:** en la junta del 15 de diciembre, Luis pidió que el RFC sea obligatorio para las empresas, como filtro contra quien use una vacante falsa para hacer daño.
**Decisiones relacionadas:** D-038 a D-042 en [`DECISIONES.md`](DECISIONES.md).

Cómo leer este documento:

- **Decidido:** lo dijo Juan Pablo o Luis. Se construye así, salvo que Luis pida un cambio.
- **Propuesta:** detalle que falta confirmar. No se programa hasta que alguien lo apruebe.

---

## 1. Para aprobar en la junta con Luis

| # | Decisión | Estado |
|---|---|---|
| 1 | **Sin RFC no se entra.** InariMex apunta a empresas medianas y grandes. Se acepta perder a los negocios informales. | Luis pidió el RFC; falta que apruebe dejar fuera a quien no lo tenga |
| 2 | **Luis revisa** las empresas y los reportes desde su panel de administrador. | Por aprobar |
| 3 | **A la empresa se le dice cuánto tarda la revisión.** Propuesta: "hasta 1 día hábil". | Por aprobar, con el tiempo exacto |
| 4 | **Sin agencias que reclutan para terceros** en el lanzamiento. | Por aprobar |
| 5 | **Sin entrevistas en casas particulares.** Solo en un domicilio de la empresa, por llamada o por videollamada. | Por aprobar |
| 6 | **La persona que registra demuestra que trabaja ahí:** correo de la empresa, INE o llamada. | Por aprobar |
| 7 | **Un reporte grave pausa de inmediato,** mientras Luis revisa. | Por aprobar |
| 8 | **Calificaciones de los dos lados desde febrero.** | Por aprobar |
| 9 | **Edad y otros filtros en las vacantes.** Hay que platicarlo: la ley limita lo que se puede pedir (sección 6). | Por platicar |

**Para el abogado de Luis, cuanto antes:** confirmar si a InariMex le aplica el Reglamento de Agencias de Colocación de Trabajadores (autorización de la STPS y qué se le puede cobrar a un candidato). La Secretaría resuelve la autorización en 15 días hábiles, así que esperar a enero deja muy poco margen antes del 11 de febrero.

---

## 2. Verificación de la empresa

### RN-27 Nadie publica sin estar verificado (decidido)
Mientras la revisan, la empresa puede entrar, llenar su perfil y preparar su vacante. La vacante se publica hasta que la empresa está verificada. Sustituye la parte de RN-20 que solo revisaba la primera vacante.

### RF-95 Datos de verificación (M, decidido)
Se piden en el primer ingreso, después del perfil (D-021), en una sola pantalla:

- RFC, razón social y código postal fiscal.
- Constancia de Situación Fiscal (PDF o foto).
- Domicilio donde se hacen las entrevistas (puede haber varios).

Criterios de aceptación:

- El RFC es obligatorio, se valida su formato y **sirve para una sola empresa**.
- Son datos privados: los ven la propia empresa y el administrador, nunca el candidato. Van en su propia tabla, no en `empresas` (D-018).
- Si algo no coincide, el mensaje dice qué corregir, sin perder lo capturado.

### RF-96 La persona trabaja ahí (M, decidido; el orden es propuesta)
El RFC prueba que la empresa existe, pero no que quien se registra trabaja ahí: viene en cualquier factura. Por eso se comprueba aparte, de lo más fácil a lo más pesado:

1. **Correo de la empresa.** Si el dominio es el de su sitio web, se confirma con un código. No cuentan Gmail, Outlook ni similares.
2. **INE y selfie,** si no tiene correo de la empresa.
3. **Llamada de Luis** al teléfono público de la empresa (el de su sitio o de Google Maps, no el que escribió al registrarse). Solo si queda duda después de 1 y 2.

Propuesta sobre la INE: guardar el resultado (quién revisó, cuándo y qué decidió) y **borrar la imagen al terminar la revisión**. El motivo es el riesgo, no el espacio: una filtración de identificaciones afecta a personas reales.

### RF-97 Revisión en el panel de administrador (M, decidido; tiempos por aprobar)
- Cola con las empresas pendientes, de la más antigua a la más nueva, con sus datos y documentos en una pantalla.
- Acciones: **aprobar**, **pedir corrección** con mensaje o **rechazar** con motivo. Todo queda en la bitácora.
- Validar el RFC contra el SAT y la lista del artículo 69-B. Al inicio se puede hacer a mano en el portal del SAT; después, con un proveedor detrás de una interfaz propia.
- **Tiempo que ve la empresa (propuesta):** "Revisamos tu empresa en hasta 1 día hábil. Te avisamos por correo."
- **Meta interna (propuesta):** 4 horas hábiles, la que ya pedía RN-20, con aviso a Luis si una solicitud se acerca al límite.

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

**Propuesta para InariMex:**

1. **Motivos cerrados.** El candidato elige qué pasó. "No me contrataron" o "no me contestaron" no son reportes: van a la calificación.
2. **La pausa depende de la gravedad.**

   | Nivel | Ejemplos | Qué pasa al instante |
   |---|---|---|
   | **Peligro** | Amenazas, acoso, sospecha de trata, lo citaron en otro lugar | Se pausa **toda la empresa** |
   | **Engaño** | Le pidieron dinero, el puesto no era el anunciado | Se pausa **esa vacante** |
   | **Otro** | Mal trato, datos equivocados | No se pausa, entra a la cola |

   Dos reportes de engaño de personas distintas pausan toda la empresa.
3. **Solo quien tuvo contacto.** Para reportar una entrevista o un trato hay que haberse postulado a esa empresa. Una vacante sospechosa la puede reportar cualquier persona con cuenta.
4. **Contar los hechos.** Se pide qué pasó y cuándo. La evidencia es opcional: nunca se frena un reporte de peligro por no traerla.
5. **La pausa no acusa.** Los candidatos ven "No disponible por ahora". Quien tiene entrevista agendada recibe aviso de que está en pausa y de no acudir hasta que se confirme.
6. **La empresa se defiende.** Recibe el motivo, **sin saber quién reportó**, y puede responder con evidencia.
7. **Decide una persona.** Luis resuelve en máximo 24 horas los de peligro (por aprobar, incluye fines de semana). Si la empresa no hizo nada, se reactiva y **recupera los días que estuvo en pausa**.
8. **Quien abusa pierde efecto, no voz.** Tras un aviso, los reportes de quien miente de forma comprobada ya no pausan en automático, pero se siguen leyendo. Un reporte de buena fe que no se pudo comprobar **nunca** se castiga.

---

## 5. Calificaciones

### RF-101 Calificaciones de los dos lados (M para febrero, decidido; detalles por confirmar con A)
**Decidido:** salen en el lanzamiento, no en una actualización posterior.

**Propuesta:**

- **Quién:** solo quienes tuvieron una entrevista agendada en InariMex y cuya fecha ya pasó.
- **A ciegas:** ninguno ve lo que puso el otro hasta que ambos contestan o pasan 14 días. En un experimento de Airbnb, ocultarlas así redujo las represalias.
- **Del candidato a la empresa:** preguntas cerradas. ¿Era el puesto anunciado?, ¿te trataron con respeto?, ¿te dieron respuesta? El promedio se publica a partir de 5 calificaciones.
- **Seguridad, aparte y privada:** "¿Te sentiste seguro?" no se promedia. Un "no" abre un reporte.
- **De la empresa al candidato:** ¿asistió?, ¿la información de su CV era correcta? **No es pública**, para no cerrarle puertas por una sola mala experiencia. Emmanuel decide cómo se muestra.
- **Sin comentarios abiertos al inicio,** porque alguien tendría que moderarlos todos.

La calificación complementa la verificación, no la sustituye: llega después de la entrevista, cuando el riesgo ya pasó. En ese mismo experimento, calificar a ciegas tampoco mejoró qué usuarios había en la plataforma.

---

## 6. Preguntas de descarte

### RF-102 Reglas (M, completa RN-15)
Ya estaba definido: hasta 5 por vacante, de Sí o No, con respuesta esperada y sin rechazo automático.

| Regla | Estado |
|---|---|
| No se pueden cambiar cuando la vacante ya tiene postulantes | Decidido |
| Al candidato no se le dice que no cumplió, y el dato no se manda a su navegador | Decidido |
| Se sugieren preguntas por sector | Propuesta |
| Las preguntas discriminatorias se detectan por palabras clave | Por platicar con Luis |

### Edad, experiencia y embarazo
**La experiencia sí se puede pedir.** **La edad no,** aunque el puesto sea activo: el artículo 133, fracción I, de la Ley Federal del Trabajo prohíbe negarse a contratar por edad, género, estado civil o condiciones de salud, entre otros. El artículo 3 permite distinciones basadas en las *calificaciones particulares* que exige el trabajo, es decir, en lo que la persona debe poder hacer.

Mientras se platica con Luis **sigue vigente RN-19**: no se pide edad. La salida es preguntar por la capacidad:

| En vez de | Preguntar |
|---|---|
| "¿Tienes menos de 30 años?" | "¿Puedes estar de pie durante un turno de 8 horas?" |
| "Buscamos gente joven" | "¿Puedes cargar cajas de hasta 20 kg?" |
| "Maestro de más de 40" | "¿Tienes al menos 5 años dando clases de esta materia?" |
| "¿Estás embarazada?" | No se pregunta |

**Automatización (propuesta):** al escribir, si aparece una palabra de la lista, la app explica el motivo y sugiere otra redacción. Si la empresa la deja, la vacante va a revisión. La lista se edita en el panel (RF-55).

---

## 7. A quién le toca

| Parte | Qué |
|---|---|
| **B · Juan Pablo** | Datos de verificación, estado de la empresa, vacante en espera, domicilios, preguntas de descarte, entrevistas, calificación desde la empresa |
| **A · Emmanuel** | Contestar el descarte, compartir entrevista, reportar, calificar desde el candidato, mostrar empresa verificada |
| **C · Curiel** | Cola de revisión y de reportes en el panel, suspensión completa, documentos privados, tabla `reportes`, correos, validación con el SAT |

**Orden propuesto para B:** preguntas de descarte, datos de verificación, entrevistas con domicilio, calificaciones. Todo antes del congelamiento del 5 de febrero.

---

## 8. Fuentes
Consultadas el 16 de diciembre de 2026. Esto no es asesoría legal: lo confirma el abogado de Luis.

- OCC, registro de reclutadores (pide RFC igual al de la constancia): https://www.occ.com.mx/empresas/inicia-sesion/crear-cuenta
- OCC, un RFC por cuenta: https://supportcenter.occ.com.mx/hc/es/articles/41245631268881-Completa-tus-datos-fiscales
- Indeed, verificación antes de publicar: https://uk.indeed.com/help/employers/articles/verification-center-document-verification-requests
- Uber, protección contra acusaciones falsas: https://www.uber.com/do/en/drive/driver-app/deactivation-review/
- Airbnb, reseñas por represalia: https://www.airbnb.ca/help/article/548/
- Ley de Servicios Digitales, artículo 23: https://prighter.com/resources/laws/dsa/articles/article-23
- Experimento de calificaciones a ciegas (Fradkin, Grewal y Holtz, 2021): https://papers.ssrn.com/abstract=2939064
- Artículo 133 de la LFT, resumen: https://idconline.mx/laboral/2021/06/08/que-les-esta-prohibido-a-los-patrones
- Ley Federal del Trabajo: https://www.diputados.gob.mx/LeyesBiblio/pdf/LFT.pdf
- Reglamento de Agencias de Colocación de Trabajadores (texto con reforma de 2014): https://tabasco.gob.mx/leyes/federales/reglamento/pdf/1384
- Línea Nacional contra la Trata: https://forbes.com.mx/?p=1393916
