# Empresa: cierre de requerimientos de la Parte B

**Estado:** decidido por Juan Pablo (B) el 17 de diciembre de 2026, después de revisar todos los documentos de empresa en `b/empresa`.
**Para qué sirve:** cierra lo que quedaba abierto en la Parte B, corrige las contradicciones entre documentos y deja **una sola lista para Luis** del 11 de enero de 2027, la última junta antes del lanzamiento.
**Relacionado:** [`SEGURIDAD-EMPRESAS.md`](SEGURIDAD-EMPRESAS.md), [`EMPRESA-REGISTRO.md`](EMPRESA-REGISTRO.md), [`EMPRESA-SUCURSALES-Y-TALENTO.md`](EMPRESA-SUCURSALES-Y-TALENTO.md), [`VACANTES-POR-SECTOR.md`](VACANTES-POR-SECTOR.md), [`PREGUNTAS-EMPRESA.md`](PREGUNTAS-EMPRESA.md).

Cómo leerlo:

- **Decidido:** se construye así. Si Luis pide un cambio el 11 de enero, se ajusta.
- **Configurable:** el número vive en `config` o en el catálogo de planes. Se programa con el valor inicial y Luis lo cambia sin tocar código.
- Los identificadores nuevos (RN-29 en adelante, RF-115 en adelante, NT-32 en adelante) son provisionales: al fusionar, revisar que no choquen con lo que hayan agregado A y C.

---

## 1. Decisiones del 17 de diciembre

| # | Decisión | Cambia |
|---|---|---|
| 1 | **El contacto del candidato (celular y correo) se muestra a la empresa hasta que el candidato confirma una entrevista.** Antes se mostraba desde la postulación. | RN-06, RF-41, matriz 6.1 de ARQUITECTURA, D-029 |
| 2 | **Los mensajes dentro de la app pasan a obligatorios** para el lanzamiento, porque sin celular a la vista son la única forma de preguntar algo antes de agendar. | RF-44 (de S a M) |
| 3 | El candidato ve el **domicilio exacto** de la sucursal antes de postularse. | RF-20 |
| 4 | **Se quita el contrato "prácticas".** "Honorarios" se queda, con un aviso visible al candidato: "Sin prestaciones de ley. Tú emites recibo." | RF-20 |
| 5 | Una sucursal puede tener **nombre propio** distinto al de la organización: "Señor Frog's, de Grupo Anderson's". | RF-103 |
| 6 | Las empresas que contratan para trabajar **en el local de un cliente** (comedores, limpieza) no entran en el lanzamiento. Se le pregunta a Luis, con prioridad baja. | — |
| 7 | La organización puede ser de cualquier estado, pero **solo registra sucursales de Ciudad de México y Estado de México**. Se valida con el código postal de la sucursal. | RF-103 |
| 8 | Una postulación puede tener **varias entrevistas**. | RF-43 |
| 9 | **Motivos de descarte** internos, de lista cerrada y opcionales (sección 6.4). | RF-42 |
| 10 | **La empresa no descarga ni imprime CV.** Todo se consulta dentro de la app. | RF-41, RF-45 |
| 11 | El dueño ve **quién abrió qué CV**, por sucursal y por usuario. | RF-104 |
| 12 | El perfil de la empresa que ve el candidato, el headhunting y las estadísticas por vacante son de **B**. | ARQUITECTURA 4 |
| 13 | **Factura manual mejorada** en el lanzamiento (sección 5.3). | RN-23, RF-47 |
| 14 | Precios a empresas **"más IVA"**, con el total antes de pagar. El CV de $49 sigue con IVA incluido. | RN-24 |
| 15 | **No se vuelve a verificar a todas cada cierto tiempo.** Se revisa por cambios, por la lista 69-B y por reportes (sección 2.3). | RF-98 |
| 16 | La constancia fiscal de una **persona física** se borra al terminar la revisión, igual que la INE. La de una persona moral se conserva mientras la cuenta esté activa. | RF-95 |
| 17 | Una empresa rechazada puede volver a solicitar a los **30 días**, con datos nuevos. | RF-97 |
| 18 | Topes contra abuso, cierre de cuenta, edición de vacantes, pausas y rango de sueldo: secciones 3 y 4. | Varias |

---

## 2. Verificación

### 2.1 Qué revisa Luis en cada empresa (pedido para C: va en su panel)

Luis no rechaza por intuición. El panel le muestra esta lista con lo que la app ya comprobó sola y lo que le toca a él.

| # | Revisión | Quién |
|---|---|---|
| 1 | El formato del RFC es válido y no está repetido en otra organización | App |
| 2 | El RFC no aparece en la lista 69-B del SAT | App (cruce mensual con el archivo público) |
| 3 | El código QR de la constancia abre una página de `sat.gob.mx` y los datos coinciden con lo capturado | Luis |
| 4 | El nombre comercial y el domicilio existen: Google Maps o el directorio DENUE del INEGI | Luis; la app puede sugerir coincidencias del DENUE |
| 5 | **Escuelas:** tiene Clave de Centro de Trabajo (CCT) en el buscador de la SEP | Luis |
| 6 | **Salud:** aparece en el catálogo CLUES de la Secretaría de Salud | Luis |
| 7 | El domicilio de entrevistas no es una casa particular | Luis |
| 8 | El giro corresponde a Salud, Restaurantes o Escuelas, y no es una agencia que recluta para terceros | Luis |
| 9 | La persona que registra: correo con dominio de la empresa confirmado, o INE, o llamada al teléfono público | App y Luis |
| 10 | No hay otra cuenta con nombre muy parecido y otro RFC | App marca, Luis decide |

Los puntos 5 y 6 no se le piden a la empresa: Luis los busca. Si una escuela o clínica real no aparece, no es motivo de rechazo por sí solo, pero sí de llamada.

### 2.2 Qué prueba cada documento (corrige RF-96)

RF-96 decía que la INE comprueba que la persona trabaja ahí. No es exacto:

| Documento | Qué prueba |
|---|---|
| Correo con dominio de la empresa | Que la persona tiene relación con la empresa |
| INE | **Quién es la persona.** Solo prueba la relación si la empresa es persona física y el nombre coincide con la constancia |
| Llamada al teléfono público | Que la empresa conoce a la persona |

Para una persona moral sin correo de dominio, la INE deja identificada a la persona responsable, y la relación se confirma con la llamada.

### 2.3 Después de aprobar (completa RF-98)

| Cuándo | Qué pasa |
|---|---|
| Cambia RFC, razón social o un domicilio | Se revisa solo ese cambio. La empresa sigue operando con los datos anteriores mientras tanto |
| Cada mes | La app cruza todos los RFC con la lista 69-B. Luis solo ve las coincidencias |
| Entra un dueño nuevo sin que otro dueño lo invite | Lo verifica Luis |
| Llega un reporte | Sección 4 de `SEGURIDAD-EMPRESAS.md` |
| Una vez al año | El dueño confirma con un botón que sus datos siguen igual. Luis no interviene |

---

## 3. Estados de la empresa

Hasta ahora no existía una tabla con lo que puede hacer la empresa en cada situación. Son **tres semáforos independientes**. Cuando chocan, **manda el más restrictivo**.

### 3.1 Verificación

| Estado | Puede | No puede |
|---|---|---|
| **Sin datos** (recién registrada) | Llenar su perfil, capturar datos de verificación, preparar vacantes en borrador | Publicar, pagar, activar la prueba, ver candidatos |
| **En revisión** | Lo mismo. Ve "Revisamos tu empresa en hasta 1 día hábil" | Lo mismo |
| **Corrección pedida** | Lo mismo, y corregir lo que pidió Luis sin perder lo capturado | Lo mismo |
| **Rechazada** | Ver el motivo y volver a solicitar a los 30 días | Todo lo demás |
| **Verificada** | Activar la prueba o pagar, y lo que permita su plan | — |

**No se cobra antes de verificar.** Si se cobrara y luego se rechazara, habría que devolver dinero, y una cuenta falsa podría usar el pago para parecer legítima.

### 3.2 Plan

| Estado | Vacantes | Postulantes que ya tiene | Base de talentos e invitaciones |
|---|---|---|---|
| **Sin plan** (verificada, nunca pagó) | Solo borradores | — | No |
| **Prueba** | Publica según el plan de la prueba | Todo | Sí, con un tope bajo de CV abiertos (configurable) |
| **Activo** | Según el plan | Todo | Según el plan |
| **Pago pendiente** (5 días de gracia) | Las publicadas siguen; no publica nuevas | Todo | **No abre CV nuevos ni invita** |
| **Vencido o cancelado** | Se pausan | Los primeros 30 días puede contestar, mover y descartar. Después, solo lectura | No. Lo guardado se conserva 90 días, bloqueado |
| **En disputa** (el banco reclamó un cargo) | Se pausan | Solo lectura | No. Ese RFC no puede comprar hasta resolverla |

Unifica RF-51 (decía solo lectura desde el primer día) con RF-107 (decía que la empresa puede contestar).

**Máximo de periodos de gracia:** 2 por año (configurable). Al tercer pago rechazado, pasa directo a "vencido". Sin este tope, una tarjeta sin fondos daría 5 días gratis cada mes.

### 3.3 Seguridad

| Estado | Qué pasa |
|---|---|
| **Normal** | — |
| **Vacante pausada por reporte de engaño** | Esa vacante se oculta ("No disponible por ahora"). Lo demás sigue igual |
| **Sucursal pausada por reporte de peligro** | Sus vacantes se ocultan, no recibe postulaciones, **deja de ver CV, contacto y mensajes** de sus postulantes, y quien tenía entrevista recibe aviso de no acudir. Puede ver el motivo (sin saber quién reportó) y responder con evidencia |
| **Organización pausada** | Lo mismo, en todas las sucursales |
| **Suspendida** (decisión de Luis) | Todo cortado. Solo ve el aviso y cómo apelar |
| **Cierre solicitado** | Sección 3.4 |

Si Luis reactiva, la empresa recupera los días de plan y de vigencia de sus vacantes que estuvo en pausa. Si la suspensión es por fraude o por un hecho grave comprobado, no hay reembolso (va en los términos).

**Ventana de los reportes (corrige RF-100).** "Dos reportes pausan todo" no tenía plazo. Queda así: dos reportes del mismo nivel, de personas distintas, **en 90 días y en la misma sucursal**, pausan la sucursal completa. Dos sucursales pausadas al mismo tiempo pausan la organización. Los plazos son configurables.

### 3.4 Cerrar la cuenta

- Solo la cierra un dueño.
- Sus vacantes se cierran y los postulantes con proceso abierto reciben aviso.
- Los datos se conservan **90 días** y después se borran. **Si hay un reporte o una disputa abierta, se conserva lo necesario hasta que se resuelva.**
- Cerrar la cuenta no borra el historial de reportes ni libera el RFC: si esa empresa vuelve a registrarse, Luis ve su historial.
- Va en los términos y en el Aviso de privacidad.

---

## 4. Reglas que se cierran

### 4.1 Contacto, mensajes e invitaciones

**RN-29 Contacto hasta la entrevista confirmada (decidido).** El celular y el correo del candidato aparecen cuando el candidato toca "Confirmo" en una entrevista. No basta con que la empresa la agende: si bastara, se agendaría cualquier cosa solo para ver el número. El celular no dice nada sobre si alguien es buen candidato.

**RF-115 Mensajes (M).**
- Un hilo por postulación. Escriben la empresa y el candidato.
- Si un mensaje trae un teléfono, un correo, un enlace o la palabra "WhatsApp" antes de una entrevista confirmada, la app **avisa y no bloquea**. A quien escribe: "Por seguridad, el contacto se comparte al confirmar la entrevista." Al candidato: "No compartas tu número antes de confirmar una entrevista."
- El candidato puede reportar un mensaje.
- La descripción de una vacante no puede traer teléfonos, correos ni enlaces: mismo filtro.

**RF-116 Invitar a postularse (M, completa RF-45).**
1. La empresa toca "Invitar" en una tarjeta o en un perfil, y elige una de sus vacantes publicadas.
2. El candidato recibe el aviso: "Hospital Jardín Neza te invita a postularte a Enfermera general".
3. El candidato tiene tres salidas:
   - **Postularme:** se vuelve una postulación normal, con sus preguntas de descarte.
   - **No me interesa:** la empresa ve "No aceptó", sin motivo.
   - **No contesta:** a los 14 días vence y la empresa ve "Sin respuesta".
4. Aceptar la invitación **ya no muestra el contacto** (corrige RN-06). Aplica RN-29.
5. No se puede invitar dos veces a la misma persona a la misma vacante.

**Topes (configurables, valores iniciales por confirmar con los planes de Luis):** 20 invitaciones al día por empresa, 3 por semana por candidato y 40 CV completos abiertos al día por usuario.

### 4.2 Vacantes

| Regla | Detalle |
|---|---|
| **Rango de sueldo** | La coincidencia y el filtro "que pague al menos" usan **el mínimo del rango**. Así, inflar el máximo no da ventaja. Si el máximo pasa del doble del mínimo, la app avisa y no bloquea |
| **Prestaciones** | Obligatorio elegir al menos "de ley" (o el aviso de honorarios). El dictamen de transparencia salarial que avanza en el Senado pide publicar sueldo y prestaciones |
| **Editar una vacante publicada** | Si cambia puesto, sueldo, domicilio o descripción, la versión anterior sigue visible mientras se aprueba la nueva |
| **Pausas y los 30 días** | Solo la pausa por reporte devuelve días. Las pausas por inactividad (14 días) y por falta de pago no detienen el plazo |
| **Vacante cubierta** | Al llenar las plazas, la app propone cerrarla y avisar a los demás postulantes |
| **Reabrir** | Si el contratado renuncia o no llega, "Reabrir vacante" recupera a los postulantes anteriores |
| **Más de 50 plazas** | Se permite con revisión de Luis |
| **Fecha de inicio** | Campo opcional en todos los sectores |
| **Facilidades de acceso** | La empresa marca rampa, elevador y similares. No se pregunta por discapacidad al candidato |

### 4.3 Entrevistas

- Varias por postulación: "Primera entrevista", "Segunda entrevista".
- Presencial solo en un domicilio verificado (RN-28), llamada o videollamada.
- **La videollamada solo acepta enlaces de Google Meet, Zoom y Microsoft Teams.** La lista es configurable.
- Tras 2 cambios de horario, la app pide confirmar o cancelar.
- La empresa puede marcar "No se presentó". Se queda dentro de ese proceso y no lo ve ninguna otra empresa.
- Si la empresa escribe una llamada como modalidad, el número aparece al confirmar, igual que en las demás.

### 4.4 CV y notas

- La empresa no descarga ni imprime CV (decidido). Si alguien más debe verlo, se le invita como usuario.
- Las **notas internas** llevan un aviso fijo: "Escribe solo hechos del proceso. El candidato tiene derecho a pedir sus datos." Las notas sobre una persona son datos personales.
- El dueño ve un registro: qué usuario abrió qué CV, cuándo y desde qué sucursal.

### 4.5 Estadísticas por vacante (S)

No es una sección nueva. Es un bloque dentro de la pantalla de cada vacante, visible para quien puede verla:

- personas que la vieron y personas que se postularon;
- cuántas cumplen las preguntas de descarte;
- cuántas hay en cada etapa;
- tiempo promedio a la primera respuesta;
- contratados contra plazas.

El dueño de una organización ve además el comparativo entre sucursales que ya estaba en `EMPRESA-REGISTRO.md`, sección 4.

**Respuesta medida por la app.** "Responde a la mayoría de las postulaciones" se calcula con los cambios de estado de los últimos 30 días, sin esperar a la encuesta. Indeed da su insignia con más de 51% de postulaciones atendidas en 30 días. Se muestra como frase, igual que la encuesta.

### 4.6 Perfil de la empresa que ve el candidato (M)

Los datos son de B; la pantalla del lado del candidato la arma A con lo que B entrega.

- Nombre, logo, descripción y sector principal.
- "Empresa verificada" con lo que se revisó, sin prometer seguridad total.
- Sucursales con su domicilio y sus vacantes abiertas.
- Las frases de respuesta y de encuesta, cuando existan.
- Nunca: RFC, razón social, usuarios ni datos de pago.

---

## 5. Pagos y fraude

El dinero entra a la cuenta de Luis por la pasarela. Estas reglas protegen ese ingreso. Las pantallas y los límites son de B; el servicio de pagos es de C.

### 5.1 Antes de cerrar la pasarela (pedido para C)

Lo decidido para organizaciones necesita cuatro cosas de la pasarela: cobro proporcional al cambiar de plan, sucursales extra como cantidad, saldo a favor y transferencia SPEI conciliada sola. Stripe las documenta. **Confirmar que Openpay también las tiene antes de cerrar el ADR-006.**

### 5.2 Reglas

| # | Riesgo | Regla |
|---|---|---|
| 1 | Pagar, abrir muchos CV y desconocer el cargo en el banco (hay hasta 90 días naturales para reclamar) | La disputa pasa la cuenta a "En disputa" (3.2). La app arma sola la evidencia: términos aceptados con fecha, pagos, CV abiertos y vacantes publicadas |
| 2 | Comprobante de transferencia falso | El plan se activa solo con la confirmación de la pasarela. Nunca con una captura, ni a mano desde el panel |
| 3 | Días de gracia como CV gratis | Durante la gracia no se abren CV nuevos, y hay máximo 2 gracias al año |
| 4 | Abuso de la prueba gratis | Una por RFC y por organización (ya decidido), empieza al quedar verificada y tiene un tope bajo de CV. Lo mismo para el mes Pro de lanzamiento |
| 5 | Factura a nombre de otro | Solo se factura a un RFC verificado de esa organización |
| 6 | Subir de plan, usar y bajar | Bajar aplica al siguiente periodo. El saldo a favor no se devuelve en efectivo |
| 7 | Tarjeta robada | Autenticación 3D Secure en el primer cobro, si la pasarela lo ofrece |
| 8 | Reembolsos, cupones o planes regalados desde el panel | Motivo obligatorio, bitácora y aviso a Luis. Un cupón, una vez por RFC |
| 9 | Plan activo sin pago por un error | Conciliación diaria entre la pasarela y la base, con alerta |
| 10 | Quién paga | Solo un dueño. Cambiar la tarjeta avisa a todos los dueños |
| 11 | Agregar una sucursal, gastar sus CV y quitarla | Ya decidido: los CV se suman al pagar y quitarla aplica al siguiente mes |

### 5.3 Factura en el lanzamiento (decidido, falta avisar a Luis)

1. La empresa paga.
2. **La solicitud de factura se crea sola,** con los datos fiscales que ya se verificaron. La empresa no toca ningún botón; solo elige el uso de CFDI una vez.
3. Luis la ve en su panel, emite la factura en su sistema y **sube el PDF y el XML**.
4. La empresa recibe un aviso y la descarga en "Pagos".
5. Plazo que ve la empresa: "Tu factura estará lista en 2 días hábiles" (configurable).

No se manda por teléfono ni por WhatsApp. La factura automática queda para después del lanzamiento y es un cambio de alcance.

---

## 6. Listas

Todas se editan en el panel (RF-55). Estas son las iniciales.

### 6.1 Motivos de reporte del candidato

| Nivel | Motivo |
|---|---|
| **Peligro** | Me amenazaron o me intimidaron |
| | Acoso u hostigamiento |
| | Me citaron en un lugar distinto al de la vacante, o en una casa |
| | Me pidieron entregar documentos originales o mi celular |
| | Me pidieron viajar o mudarme de inmediato |
| | Me pidieron fotos o información íntima |
| | Creo que es una oferta falsa para hacer daño |
| **Engaño** | Me pidieron dinero (cuota, curso, uniforme, examen médico) |
| | El puesto o el sueldo no eran los anunciados |
| | Me pidieron trabajar sin pagarme |
| | Se quedan con las propinas |
| | La empresa no es la que dice ser |
| | Me pidieron datos bancarios o contraseñas |
| **Otro** | Me hicieron una pregunta discriminatoria |
| | Me trataron mal |
| | La vacante tiene datos equivocados |
| | Me pidieron mi contacto antes de la entrevista |
| | La vacante ya estaba cubierta |

No son motivos: "No me contrataron" y "No me contestaron".

### 6.2 Motivos de reporte de la empresa sobre un candidato

Amenazas o acoso · Documentos o datos falsos · Se hizo pasar por otra persona · Lenguaje ofensivo en los mensajes · Mensajes repetidos sin relación con la vacante.

Los ve solo Luis. **Nunca los ve otra empresa** (LFT, art. 133, fracción IX). "No se presentó" no es un reporte: es una marca dentro de ese proceso.

### 6.3 Palabras que avisan en vacantes y preguntas (RN-19)

La app compara sin importar mayúsculas ni acentos. Avisa, explica y sugiere otra redacción; no bloquea.

| Tema | Palabras |
|---|---|
| Edad | edad, años cumplidos, menor de, mayor de, máximo de años, joven, jóvenes |
| Sexo | sexo, masculino, femenino, solo hombres, solo mujeres, señorita, caballero, dama |
| Estado civil y familia | estado civil, soltero, soltera, casado, casada, sin hijos, hijos, embarazo, embarazada, gravidez |
| Apariencia | buena presentación, excelente presentación, buena imagen, tez, estatura, complexión, peso, talla, tatuajes, piercings, fotografía |
| Salud | VIH, enfermedades, discapacidad, examen médico |
| Origen y creencias | religión, nacionalidad, extranjeros, indígena |
| Otros | antecedentes no penales, buró de crédito, sindicato |
| Contacto | teléfonos, correos, enlaces, WhatsApp, Telegram |

Falsos positivos conocidos: "tercera edad", "años de experiencia", "talla de uniforme".

**Las señales de riesgo de fraude y de trata no van en este documento ni en el repositorio** (RF-98). Viven en `config`.

### 6.4 Motivos de descarte (internos y opcionales)

No cumple un requisito de la vacante · Experiencia insuficiente para el puesto · Horario o disponibilidad · Sueldo esperado fuera del rango · Distancia · No respondió · No se presentó a la entrevista · Ya no le interesa · La vacante se cubrió con otra persona · Otro.

Sin texto libre. El candidato sigue viendo "La empresa siguió con otros perfiles".

### 6.5 Vacantes que no se permiten (van en los términos)

1. Las que cobran algo al candidato: cuota, curso, uniforme, examen o material.
2. Ventas multinivel, por catálogo o que piden invertir.
3. Solo comisión, sin sueldo base.
4. Trabajo sin pago, incluido el "día de prueba".
5. Las de otra empresa (agencias que reclutan para terceros).
6. Las que no son de Salud, Restaurantes o Escuelas.
7. Las de fuera de Ciudad de México y Estado de México, y las que piden mudarse o viajar al extranjero.
8. Trabajo en casas particulares.
9. "Empresa confidencial".
10. Varias plazas distintas en un mismo anuncio.
11. Las que ponen datos de contacto en la descripción.
12. Entretenimiento para adultos, edecanes, modelaje y masajes.

---

## 7. Avisos nuevos de empresa

No estaban en el catálogo de REQUERIMIENTOS, sección 6. B define el contenido y C los envía.

| ID | Para | Cuándo | ¿Se puede apagar? |
|---|---|---|---|
| NT-32 | Empresa | Verificación aprobada, con corrección pedida o rechazada | No |
| NT-33 | Invitado | Lo invitan como encargado o reclutador (vence en 7 días) | No |
| NT-34 | Dueño | Alguien pide acceso a su organización (recordatorio al día 1 y al 3) | No |
| NT-35 | Dueño y encargado | Vacante, sucursal u organización pausada por un reporte, con el motivo | No |
| NT-36 | Dueño y encargado | Luis resolvió un reporte | No |
| NT-37 | Encargado | Vacante sin atender: recordatorio a los 7 días y pausa a los 14 | No |
| NT-38 | Dueño | La bolsa de CV llegó al 80% | Sí |
| NT-39 | Dueño | Pago rechazado: día 0, 3 y 5 (sustituye a NT-15) | No |
| NT-40 | Dueño | El banco abrió una disputa por un cargo | No |
| NT-41 | Dueño | Tu factura está lista | No |
| NT-42 | Empresa | El candidato confirmó la entrevista; ya puedes ver su contacto | No |
| NT-43 | Empresa | El candidato aceptó o no aceptó tu invitación | Sí |
| NT-44 | Dueño | Confirma una vez al año que tus datos siguen igual | No |
| NT-45 | Dueño | Tus resultados de la encuesta ya se pueden ver (y 30 días antes de hacerlos públicos) | No |
| NT-46 | Administrador | Empresa por verificar, coincidencia en la lista 69-B, disputa, solicitud de factura | Configurable |

NT-12 ("primera vacante aprobada") se sustituye por NT-32.

---

## 8. Correcciones a otros documentos

| Dónde | Decía | Debe decir |
|---|---|---|
| RN-06 | Contacto al postularse o aceptar invitación | Contacto al confirmar una entrevista (RN-29) |
| RN-11 | Una prueba por correo, celular y nombre | Una por RFC y por organización; empieza al quedar verificada |
| RN-12 | El beneficio se activa al publicar en 14 días | Por definir con Luis: contar desde que la empresa envió sus datos de verificación |
| RN-20, RF-22, NT-12 | Solo la primera vacante pasa por revisión | Nadie publica sin estar verificado (RN-27) |
| RN-23, RF-47 | La empresa solicita la factura | La solicitud se crea sola al pagar (5.3) |
| RN-24 | Precios siempre con IVA incluido | A empresas, "más IVA" con el total antes de pagar |
| RF-20 | Contratos: incluye "prácticas"; ubicación por dirección o solo municipio | Sin "prácticas"; domicilio exacto de la sucursal |
| RF-44 | S | M (RF-115) |
| RF-51 | Sin plan: solo lectura 30 días | Tabla 3.2 |
| RF-100, tabla de niveles | Peligro pausa toda la empresa | Pausa la sucursal; ventana de 90 días (3.3) |
| RF-96 | La INE prueba que la persona trabaja ahí | Sección 2.2 |
| REQUERIMIENTOS 1.5 | Facturación CFDI automática fuera de alcance | Igual; en el lanzamiento va la manual mejorada |
| REQUERIMIENTOS 2 y 7.5 | Dueño y reclutador; `empresas` con RFC | Dueño, encargado y reclutador; organización, sucursales y RFC en tablas aparte (RF-103, RF-104) |
| ARQUITECTURA 6.1 | Correo y celular: si se postuló o aceptó invitación. Video: desde la postulación | Contacto con entrevista confirmada. Video desde "En revisión" |
| D-020 | Un solo turno, catálogo común | Turnos por sector (D-052) |
| D-023 | Pausar no detiene el plazo | Igual, salvo la pausa por reporte (4.2) |

---

## 9. Lo que B necesita de A y de C

Los requerimientos de B están cerrados, pero estas piezas no dependen de B. **Hay que acordarlas antes de programar encima.**

### De C (Curiel)

| # | Qué | Por qué urge |
|---|---|---|
| 1 | **Modelo de datos de organización, sucursal y RFC.** Hoy existen `empresas` y `empresa_miembros` con una cuenta por empresa (D-017). Lo nuevo pide que una sucursal no vea a los postulantes de otra, así que cambian `privado.mi_empresa()` y las políticas de RLS | Es el cambio más grande. Todo lo de B se construye encima |
| 2 | Contacto del candidato visible solo con entrevista confirmada, y video desde "En revisión": cambian `puede_ver_perfil` y la matriz 6.1 | Seguridad |
| 3 | Confirmar la pasarela con lo de 5.1 | Se cierra el 18 de diciembre |
| 4 | Panel: lista de verificación (2.1), cola de reportes, disputas, subir factura, cruce con 69-B | Sin panel no hay verificación |
| 5 | `vistas_perfil` con usuario y sucursal, para el registro de quién abrió qué | Regla 11 de la sección 1 |
| 6 | Coincidencia con los turnos por sector y con el mínimo del rango de sueldo (RF-34) | Cambia el orden de "Para ti" |
| 7 | Distancia: código postal del candidato, proveedor del mapa y licencia del catálogo | RF-108 |
| 8 | Avisos NT-32 a NT-46 y las tareas programadas (14 días, gracia, vencimientos, 69-B) | — |
| 9 | Quién construye los mensajes (RF-115). La tabla `mensajes` no está asignada a ninguna parte | Ahora es M |

### De A (Emmanuel)

| # | Qué |
|---|---|
| 1 | Código postal y colonia en el CV (RF-108) |
| 2 | Campos por sector en el CV: guardias, materias y nivel, horas libres (RF-111) |
| 3 | Quitar la foto (RF-109), si Luis lo aprueba |
| 4 | "Confirmo" de la entrevista como el momento en que se comparte el contacto, con aviso claro al candidato |
| 5 | Reportar (6.1), compartir entrevista, encuesta y avisos de seguridad (RF-99, RF-101) |
| 6 | Aceptar o rechazar invitaciones (RF-116) y "Ocultar mi perfil a estas empresas" |
| 7 | Pantalla del perfil de la empresa (4.6) y aviso de honorarios en la vacante |

---

## 10. Lista única para Luis · 11 de enero de 2027

Es la última junta antes del lanzamiento. Sustituye a las listas de `PREGUNTAS-EMPRESA.md` y de `SEGURIDAD-EMPRESAS.md`, sección 1.

### 10.1 Solo aprobar (ya lo decidimos)

1. RFC obligatorio, y nadie publica hasta que él verifica a la empresa.
2. A la empresa se le dice "hasta 1 día hábil". Su meta interna: 4 horas hábiles.
3. Su lista de revisión por empresa (sección 2.1).
4. Sin agencias, sin entrevistas ni trabajo en casas particulares, sin "empresa confidencial".
5. La persona se identifica con correo de la empresa, INE o llamada. La INE y la constancia de personas físicas se borran al terminar.
6. Un reporte grave pausa de inmediato y él decide cada uno.
7. No se pide edad ni otros datos que la ley prohíbe; la app avisa a la empresa.
8. Sin vacantes de tiempo completo debajo del salario mínimo. Sin "prácticas".
9. Encuesta después de la entrevista desde febrero; resultados públicos después.
10. Organizaciones con sucursales, solo en Ciudad de México y Estado de México.
11. Una vacante se pausa si nadie la atiende en 14 días.
12. El CV sin foto, y el video se abre después del primer filtro.
13. **El celular y el correo del candidato se ven hasta que confirma una entrevista.**
14. **La empresa no descarga CV.**
15. **Precios a empresas "más IVA".**
16. **La factura la sube él al panel en 2 días hábiles; la solicitud le llega sola.**
17. No se vende "ilimitado"; planes separados para un local y para organizaciones.
18. Pago rechazado: 5 días de gracia, sin abrir CV nuevos, máximo 2 veces al año.
19. No se cobra antes de verificar, y la prueba empieza al quedar verificada.
20. Al cerrar una cuenta se conservan los datos 90 días, o más si hay un reporte abierto.

### 10.2 Contestar

| # | Pregunta | Sin esto no se puede |
|---|---|---|
| 1 | Precios y límites de cada plan: vacantes, CV al mes, sucursales, usuarios, costo de la sucursal extra | Lanzar |
| 2 | Qué plan lleva la prueba gratis y cuántos CV permite | Lanzar |
| 3 | ¿El recorrido de talento va en todos los planes o solo en el mayor? | Lanzar |
| 4 | ¿Quién lo cubre cuando no pueda revisar empresas o reportes? | Lanzar |
| 5 | Política de reembolsos (P-15) | Defender una disputa |
| 6 | Términos y Aviso de privacidad con su abogado, con las reglas de este documento | Lanzar |
| 7 | Empresas pre-registradas: ¿se verifican desde el 1 de febrero? ¿Desde cuándo cuentan los 14 días del beneficio? | Correo del 11 de febrero |
| 8 | ¿El PDF del CV es gratis para quien fue contratado? La empresa lo pedirá para su expediente y no puede descargarlo | — |
| 9 | ¿Más seguridad o más clientes? Opciones A, B o C para quien no tiene RFC | — |
| 10 | ¿Habrá un plan accesible para un solo local? | Precios |
| 11 | ¿Puestos administrativos y de servicios generales dentro de los tres sectores? | — |
| 12 | ¿Empresas de comedores o limpieza que trabajan en el local de un cliente? ¿Enfermería y cuidado a domicilio? | — |
| 13 | ¿Factura automática después del lanzamiento? Es un cambio de alcance y usa sus sellos fiscales | — |
| 14 | Trámite de la STPS por el headhunting (el equipo lo platica antes) | — |

### 10.3 Para su abogado

Mínimo en medio tiempo, por horas y honorarios · Carta de antecedentes no penales en escuelas · Médicos residentes y guardias · Qué promete "Empresa verificada" · Uso de los datos de candidatos por parte de las empresas · Qué se conserva al cerrar una cuenta con un reporte abierto · Qué se entrega si una fiscalía pide información · Si la Ley de Protección al Consumidor aplica cuando el cliente es una empresa.

---

## 11. Orden de construcción de la Parte B

Acordado con Curiel el 17 de diciembre: B empieza por las tablas y C revisa sus funciones cuando B termine.

### Fase 0 · Tablas y permisos (va primero; nada más se construye antes)

Todo lo demás de B se apoya en esto. Como no hay nada en producción, cambiarlo ahora evita migrar datos después.

| # | Tarea | Listo cuando |
|---|---|---|
| 1 | Migración de las tablas de B: organizaciones, RFC, sucursales, miembros, sucursales por miembro, invitaciones de equipo, solicitudes de acceso y verificaciones. Esquema en `PEDIDOS-DE-B-PARA-A-Y-C.md`, sección 2.1 | Corre en local sobre una base limpia |
| 2 | `vacantes` con `sucursal_id` obligatorio, jornada, horas por semana y campos por sector | Ninguna vacante existe sin sucursal |
| 3 | Los tres semáforos de estado (sección 3): verificación, plan y seguridad | Cada estado tiene su columna y sus transiciones válidas |
| 4 | RLS por sucursal: encargado y reclutador leen solo lo de sus sucursales; el dueño, todo. B deja propuesta `privado.mis_sucursales()` en el PR para que Curiel la revise | Pruebas pgTAP que intentan leer otra sucursal y fallan |
| 5 | Contacto del candidato solo con entrevista confirmada, y video desde "En revisión" | Pruebas pgTAP por cada renglón de la matriz 6.1 |
| 6 | Semilla nueva: una organización con dos sucursales y tres usuarios (dueño, encargado, reclutador), un local único y una empresa en revisión | Las cuentas de prueba entran y ven lo que les toca |
| 7 | Ajustar lo ya construido a las tablas nuevas: perfil de empresa, publicar vacante, mis vacantes y bandeja (#26, #28, `b/mis-vacantes`, `b/bandeja`) | Las pruebas existentes pasan |

**Cerrada el 19 de diciembre** (D-064); ya está en `main` y las ramas nuevas salen de ahí. Se cerró con PR a `b/empresa` con el visto bueno de Curiel sobre las funciones de `privado` y sobre `postulaciones`.

### Fase 1 · Registro y verificación
Incluye el lugar privado para las constancias (D-065). Registro con "¿Para cuántos locales vas a contratar?", datos de verificación, estados de la empresa, invitaciones y roles. La cola de revisión es de C.

### Fase 2 · Vacantes
Campos por sector, sueldo mínimo y jornada, preguntas de descarte con el filtro de palabras, página pública, vigencia, pausas y renovar.

### Fase 3 · Postulantes (lo que se enseña el 11 de enero)
Bandeja con video y descarte, mover en el embudo, motivos de descarte, entrevistas, mensajes, base de talentos con límites, invitaciones, elegir plan y pagar en modo prueba, solicitud de headhunting.

### Fase 4 · Antes del congelamiento del 5 de febrero
Recorrido de talento, reportes y pausas, encuesta, estadísticas por vacante, factura manual, registro de quién abrió qué CV.

### Después del lanzamiento, si no alcanza
Unir sedes registradas por separado, repartir el plan entre sucursales, cambio de sede, abono proporcional y plan a la medida.

El diseño de las pantallas va en paralelo desde la Fase 0: no depende de las tablas.

---

## 12. Fuentes

Consultadas el 17 de diciembre de 2026. Esto no es asesoría legal.

- Indeed, verificación de empleadores: https://ca.indeed.com/help/job-seekers/articles/360040122511-how-to-verify-suspicious-employer-communication
- Indeed, cuentas fraudulentas retiradas en 2026: https://aijourn.com/inside-indeeds-ai-hunt-for-fake-employers-before-anyone-applies/
- Indeed, insignia de empleador que responde: https://help.workable.com/hc/en-us/articles/16965390312215-What-is-a-Responsive-Employer-Badge-on-Indeed
- Indeed, costos prohibidos para el candidato: https://in.indeed.com/help/employers/articles/prohibited-job-seeker-costs
- Indeed, prácticas solo pagadas: https://ie.indeed.com/help/employers/articles/policy-non-job-posting
- LinkedIn, verificación en vacantes: https://www.linkedin.com/help/linkedin/answer/a1492056
- LinkedIn, cómo se verifican sus miembros: https://techcrunch.com/?p=3077445
- Consejo Ciudadano, ofertas de empleo falsas y trata: https://politica.expansion.mx/cdmx/2026/04/20/3-de-10-victimas-trata-de-personas-ofertas-de-empleo-falsas
- SAT, validar la constancia con su código QR: https://www.cronista.com/mexico/actualidad-mx/el-sat-encendio-las-alarmas-esta-es-la-unica-forma-de-validar-tu-csf-y-millones-de-contribuyentes-estan-en-riesgo
- SAT, listado del artículo 69-B: https://www.sat.gob.mx/minisitio/DatosAbiertos/contribuyentes_publicados.html
- INEGI, API del DENUE: https://www.inegi.org.mx/servicios/api_denue.html
- SEP, consulta de la Clave de Centro de Trabajo: https://siged.sep.gob.mx/SIGED/escuelas.html
- Secretaría de Salud, lineamientos de la CLUES: https://sidof.segob.gob.mx/notas/docFuente/5761090
- Transparencia salarial, dictamen del Senado: https://www.mijares.mx/noticias/la-comision-de-trabajo-del-senado-aprueba-reformas-a-la-ley-federal-del-trabajo-en-materia-de-desconexion-digital-y-transparencia-salarial
- Becarios y la Ley Federal del Trabajo: https://factorial.mx/blog/contratar-becario-mexico
- OCC, precios "más IVA": https://www.occ.com.mx/empresas/precios
- Ley Federal de Protección al Consumidor, artículo 7 Bis: https://www.elcontribuyente.mx/2022/10/los-precios-deben-publicitarse-con-el-iva-incluido/
- Plazo de 90 días para reclamar un cargo: https://news.culturacolectiva.com/noticias/mexico/aclaracion-cargo-no-reconocido-banco-procedimiento/
- Stripe, transferencias bancarias en México: https://docs.stripe.com/payments/mx-bank-transfers
- Stripe, abuso de pruebas gratis: https://stripe.com/es/blog/how-stripe-radar-helps-prevent-free-trial-abuse
