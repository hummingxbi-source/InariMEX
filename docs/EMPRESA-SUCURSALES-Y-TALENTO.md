# Empresa: organizaciones, sucursales, sueldos y recorrido de talento

**Estado:** requerimientos de la Parte B definidos con Juan Pablo el 16 de diciembre de 2026.
**Relacionado:** [`SEGURIDAD-EMPRESAS.md`](SEGURIDAD-EMPRESAS.md) (verificación, reportes, encuesta) y [`PREGUNTAS-EMPRESA.md`](PREGUNTAS-EMPRESA.md) (todas las preguntas y respuestas).

- **Decidido:** se construye así, salvo que Luis pida un cambio.
- **Propuesta:** no se programa hasta que alguien lo apruebe.

---

## 1. Organizaciones y sucursales

### La idea (decidido, de Juan Pablo, 16 dic)
Una **organización** es el nombre general: "Hospital Jardín". De ella salen sus **sucursales**: "Hospital Jardín Neza" y "Hospital Jardín Metepec". **Cada vacante se publica desde una sucursal**, y eso es lo que ve el candidato.

```
Organización: Hospital Jardín      (marca, dueño, plan y pagos)
├─ RFC verificados: uno o varios
├─ Sucursal Neza       → domicilio, RFC que usa, vacantes, postulantes, usuarios
└─ Sucursal Metepec    → domicilio, RFC que usa, vacantes, postulantes, usuarios
```

**Qué mejora frente a la versión anterior.** Antes la empresa era un RFC y las franquicias quedaban fuera. Ahora la organización es la **marca**, y puede tener varios RFC. Sirve para grupos donde cada hospital, escuela o restaurante tiene su propia razón social.

### Pros y contras

| A favor | En contra | Cómo se resuelve |
|---|---|---|
| El candidato sabe exactamente dónde trabajaría | Más pantallas y permisos que construir | Quien tiene un solo local no ve nada de esto |
| La distancia sale del domicilio real de la sucursal | Hay que ubicar bien cada domicilio | Al crear la sucursal se confirma el punto en un mapa |
| Nadie comparte contraseña | El dueño tiene que administrar usuarios | Un encargado por sucursal le quita trabajo |
| Un solo pago y un solo lugar para ver todo | Si falla el pago, se detienen todas | 5 días de gracia y avisos al dueño (RF-53) |
| Un problema en un local no detiene a los demás | Alguien puede usar la marca de otro | Nombres parecidos le avisan a Luis antes de aprobar |

Indeed trabaja parecido: sus sedes se agrupan bajo una empresa matriz y comparten límite, y pide una publicación por cada ubicación real.

### RF-103 Organización y sucursales (M)

| Es de la organización | Es de cada sucursal |
|---|---|
| Nombre general, logo y descripción | Nombre corto ("Neza"), domicilio y punto en el mapa |
| RFC verificados (uno o varios) | Cuál de esos RFC usa |
| Dueño, plan y pagos | Encargado y reclutadores |
| Límites del plan | Vacantes, postulantes y entrevistas |

Criterios de aceptación:

- El nombre se arma solo: "Hospital Jardín" + "Neza". Nadie lo escribe dos veces.
- **Toda empresa tiene al menos una sucursal,** aunque no lo sepa. Con un solo local, la app la crea con su domicilio y no muestra la palabra "sucursal".
- Ninguna vacante existe sin sucursal.
- Cada RFC y cada domicilio nuevo se revisa una vez (RN-27, RN-28). Agregar una sucursal con un RFC ya verificado solo revisa el domicilio.
- Para abrir el mismo puesto en varias sucursales hay un botón "Publicar también en…" que crea **una vacante por sucursal**, cada una con sus postulantes.
- Un candidato puede postularse a dos sucursales. Cada una lleva su proceso.
- Al cerrar una sucursal, sus vacantes se cierran y sus postulantes reciben aviso.
- El dueño ve todas juntas o filtra por una.

**Casos raros:**

| Caso | Qué pasa |
|---|---|
| Neza se registra por su cuenta y la organización ya existe | No entra sola, tiene que pedir acceso (decidido). Ver `EMPRESA-REGISTRO.md`, camino 5. |
| Dos sucursales ya tenían cuentas separadas | Luis las une a petición de ambas. Automático, después del lanzamiento. |
| Venden una sucursal o cambia de dueño | Se separa con sus vacantes nuevas. El historial se queda donde ocurrió. |
| Trabajo desde casa | Se publica desde una sucursal, marcado como remoto. No se calcula distancia. |
| El puesto se mueve entre sedes | Se publica en la sede base y se marca "trabajas en varias sedes". |
| Oficinas corporativas | Son una sucursal más. |

### RF-104 Usuarios y permisos (M, sustituye a RF-07)
Dueño de la cuenta, encargado de sucursal y reclutador **opcional**. El dueño y el encargado también reclutan. La tabla completa, los caminos de registro y lo que se puede hacer dentro de la organización están en [`EMPRESA-REGISTRO.md`](EMPRESA-REGISTRO.md).

### RF-107 Pagos de una organización (M, propuesta; LUIS define precios)

| Opción | A favor | En contra |
|---|---|---|
| **A. Paga la organización y se comparte (recomendada)** | Un cobro, simple de construir y de entender | Una sucursal puede gastarse el límite de todas |
| B. Paga cada sucursal | Cada una controla su gasto | Muchos cobros y tarjetas; una paga y otra no |
| C. Las dos, a elegir | Flexible | Lo más complejo. Mejor después del lanzamiento |

**Decidido por Juan Pablo: opción A.** Ejemplo con números en [`EMPRESA-REGISTRO.md`](EMPRESA-REGISTRO.md), sección 5.

Con la opción A:

- El plan incluye cierto número de sucursales, y cada sucursal extra tiene un costo mensual. Así una cadena de 40 no paga lo mismo que un solo local.
- El dueño puede repartir el plan entre sus sucursales (RF-113).
- No se vende "ilimitado": el límite crece con las sucursales que se pagan (decidido, falta Luis). Hay planes para organizaciones (RF-114). Detalle en `EMPRESA-REGISTRO.md`, sección 5.
- La factura sale a **un** RFC que elige el dueño. Si cada sucursal necesita su propia factura, por ahora se registran como organizaciones separadas.
- **Bajar de plan (decidido):** el dueño elige qué sucursales siguen activas y las demás se pausan. Nada se borra.
- **Pago rechazado (decidido):** 5 días de gracia. Se avisa al dueño el mismo día, al tercero y al quinto. Después se pausan las vacantes, pero la empresa sigue viendo a sus postulantes para poder contestarles.
- Una organización tiene una sola prueba gratis, no una por sucursal.

### RF-108 Distancia real (M, decidido)
Juan Pablo tiene razón: sin el domicilio de la sucursal, la distancia no es confiable. Hoy se compara municipio con municipio.

| Dato | De dónde sale |
|---|---|
| Dónde está el trabajo | Punto exacto de la sucursal, confirmado en el mapa |
| Dónde vive el candidato | Su **código postal y colonia**. No se pide calle ni número |

- Se muestra **"a unos 8 km"**, en línea recta y redondeado.
- **No se prometen minutos.** Calcular el tiempo de traslado requiere un servicio de rutas de paga, y en la Ciudad de México cambia mucho según la hora. Corrige el ejemplo "vive a 15 minutos" que se había puesto antes.
- La empresa ve la distancia, nunca la colonia ni el código postal del candidato.
- Si el candidato puede llegar a otra sucursal más cercana con el mismo puesto, se le sugiere.
- Cambia RF-01 y RF-10: se agrega el código postal (A).
- **Por resolver (C):** proveedor del mapa y su costo, y qué catálogo de códigos postales se puede usar. El archivo de texto de Correos de México prohíbe el uso comercial; hay que confirmar la licencia de la versión publicada en datos.gob.mx.

### Reportes con sucursales (decidido, ajusta RF-100)
Un reporte de peligro pausa **la sucursal**. Si llega otro de una persona distinta, o el problema es de toda la organización, se pausa completa.

---

## 2. Sueldo y jornada

### RF-106 Nadie publica debajo del mínimo (M, decidido)
OCC tampoco permite publicar sueldos por debajo del mínimo.

- Se agrega el campo **jornada**: tiempo completo, medio tiempo o por horas.
- En tiempo completo, el sueldo más bajo del rango no puede ser menor al **mínimo general: $10,588.65 al mes** desde el 1 de enero de 2027.
- El mensaje explica, no solo rechaza: "El salario mínimo en 2027 es de $10,588.65 al mes. Por ley, una vacante de tiempo completo no puede ofrecer menos."
- También se avisa antes, junto al campo, para que nadie se entere al final.
- El monto vive en `config` y Luis lo actualiza cada enero. Las vacantes que queden abajo reciben aviso para corregirse.
- Se piden las **horas por semana** y se avisa si pasan de 46, el máximo de 2027.

**Mínimos por oficio.** Algunos puestos tienen un mínimo más alto que el general. Ejemplos para 2027, convertidos a mes (monto diario por 365 entre 12):

| Puesto | Al día | Al mes |
|---|---|---|
| Cajero de máquina registradora | $361.16 | $10,985.28 |
| Cocinero mayor en restaurantes | $406.70 | $12,370.46 |
| Secretario auxiliar | $413.93 | $12,590.37 |
| Técnico en trabajo social | $448.43 | $13,639.75 |

Propuesta: en estos puestos la app **avisa** y no bloquea, porque el nombre de la vacante no siempre coincide con el oficio de la lista.

**Para el abogado:** cómo calcular el mínimo en medio tiempo, por horas y honorarios.

---

## 3. Recorrido de talento (pedido de Luis, RF-46)

### Qué buscamos
Que revisar CV sea tan fácil que la persona quiera seguir, y que encontrar gente buena sea la recompensa. Lo medimos con **invitaciones enviadas y entrevistas logradas**, no con minutos en pantalla: una empresa paga cada mes si contrata, no si pasa horas viendo perfiles.

### RF-105 Descubrir talento (M, sustituye a RF-46; propuesta)

**La tarjeta.** Una persona a la vez, a pantalla completa en celular y al centro en computadora:

- nombre e inicial del apellido, puesto, años de experiencia, zona y disponibilidad;
- **"Por qué te la mostramos":** "Está a unos 6 km, busca turno matutino y tiene 3 años en urgencias";
- 3 habilidades que pide tu vacante;
- tres botones: **Siguiente**, **Guardar** e **Invitar**.

**Lo que hace que quieras seguir:**

| Recurso | Cómo se aplica |
|---|---|
| Sin esperas | La siguiente tarjeta ya está cargada |
| Acierto pronto | Las mejores coincidencias van primero |
| Aprende de ti | Lo que guardas o saltas ajusta el orden. LinkedIn Recruiter hace algo parecido |
| Avance con sentido | "12 de 25 de hoy · 3 guardados" |
| Motivo para volver | Cada día hay una selección nueva: "Hoy hay 8 personas nuevas para Enfermera general" |
| Sin miedo a equivocarse | "Deshacer" regresa la última tarjeta |
| Retomar | Al volver, sigue donde te quedaste |
| Respuesta | "Ana aceptó tu invitación" es el mejor motivo para regresar |

**Selección diaria, no infinita (decidido).** Hasta 25 personas al día por vacante, el mismo tope que documentó LinkedIn para sus recomendaciones. Al terminar: "Ya viste a todas las de hoy. Mañana te traigo más", con la opción de buscar a mano. Razones:

1. Al inicio habrá pocos candidatos: un recorrido infinito se acabaría el primer día y la app se vería vacía.
2. Da un motivo para volver mañana.
3. El desplazamiento infinito está bajo revisión: en febrero de 2026 la Comisión Europea lo señaló, de forma preliminar, como parte del diseño adictivo de TikTok. No nos obliga en México, pero marca hacia dónde va la regla.

**Lo que no hacemos:** urgencia falsa ("¡3 empresas lo están viendo!"), contadores inventados, esconder cuántos perfiles te quedan, avisos por cualquier cosa ni premios al azar.

### Qué se cobra (decidido; Luis define en qué planes)
**Ejemplo.** Una empresa con 30 CV al mes abre el recorrido y ve pasar 100 tarjetas con el resumen de cada persona: no gasta nada. Le interesan 12 y abre su CV completo: le quedan 18.

| Acción | ¿Gasta del límite del plan? |
|---|---|
| Ver la tarjeta con el resumen | No |
| **Abrir el CV completo** | **Sí, una vez por persona al mes** (RF-45) |
| Ver a quien se postuló a tu vacante | **Nunca** |
| Guardar o saltar | No |
| Invitar | No gasta perfiles, pero tiene un tope diario contra el spam |

Así todos pueden recorrer y el límite aparece justo cuando hay interés real. Al acercarse se avisa ("Te quedan 5 CV este mes"), y al llegar se ofrece esperar o subir de plan, sin perder lo guardado.

**Luis decide:** si el recorrido está en todos los planes con límite de CV (recomendado) o solo en el más grande, como decía RF-46.

### Trato justo para los candidatos
- **Sin foto en la tarjeta (decidido)** y, como propuesta, sin foto en ninguna parte. Ver RF-109.
- Nunca se muestra edad, estado civil, correo ni celular.
- Solo aparece quien aceptó ser visible (RN-05).
- El orden no siempre castiga a los nuevos: la selección diaria reserva lugar para perfiles recién llegados.
- Todo funciona con botones y teclado. Deslizar es un atajo, no la única forma.

### RF-109 Quitar la foto del CV (propuesta; falta Emmanuel y Luis)
Juan Pablo propone quitarla por completo, porque se presta a discriminar.

| A favor | En contra |
|---|---|
| Un experimento en México envió CV iguales con fotos distintas y encontró discriminación contra mujeres de apariencia indígena | Algunas empresas la van a pedir |
| Menos datos personales que cuidar | Emmanuel ya construyó la foto: subirla, recortarla, los 3 diseños y la semilla |
| Nadie tiene que revisar fotos inapropiadas | Los diseños del CV se tienen que ajustar |

**Recomendación: quitarla de toda la app** y usar iniciales. Dejarla "opcional" no resuelve nada: quien no la pone queda como sospechoso.

**¿Y el video?** Juan Pablo y el equipo notaron que quitar la foto pierde sentido si luego hay un video con la cara. Es cierto: un estudio encontró que la apariencia influye en la calificación de las entrevistas en video. Pero la foto la ven **todas** las empresas que recorren talento, y el video solo una empresa a la que la persona decidió postularse. Para que quitar la foto sirva:

- **(Decidido) El video está cerrado hasta que la empresa pasa a la persona a "En revisión".** Así decide con el CV, y la cara no influye en el primer filtro.
- Solo se pide si la vacante lo necesita, con una pregunta sobre el trabajo.
- En el recorrido de talento nunca hay video.
- El candidato puede reportar una pregunta de video que no tenga que ver con el puesto.

---

## 4. Más requerimientos que salieron

| # | Tema | Recomendación | Decide |
|---|---|---|---|
| 15 | **Que mi jefe actual no me vea.** Un candidato con trabajo puede meterse en problemas si su empresa lo encuentra. | "Ocultar mi perfil a estas empresas". Importante para que la gente acepte ser visible. | A |
| 16 | **Saber quién vio mi CV.** | Mostrar al candidato "2 empresas vieron tu CV esta semana", sin decir cuáles. | A |
| 17 | **Invitaciones en exceso.** | Tope por empresa al día y por candidato a la semana. "No me interesa" no avisa el motivo. | A y B |
| 18 | **Copia masiva de CV.** | Sin descarga de la base, límite de aperturas por hora y prohibirlo en los términos. | C |
| 19 | **Uso de los datos fuera de la app.** | En los términos: la empresa solo los usa para esa contratación y no arma su propia base. OCC pide algo similar. | Luis y abogado |
| 20 | **Persona ya contratada.** | Sale sola del recorrido y se le pregunta si quiere seguir visible. | A |
| 21 | **Perfiles abandonados.** | Tras 60 días sin actividad se pregunta "¿Sigues buscando?" y, si no contesta, se oculta. | A |
| 22 | **Plazas cubiertas.** | Al llenar las plazas, la app propone cerrar la vacante y avisar a los demás postulantes. | B |
| 23 | **Cambio a un plan menor** con más vacantes o usuarios de los permitidos. | La empresa elige cuáles conserva. Nada se borra. | B y Luis |
| 24 | **Perfiles guardados al terminar el plan.** | Se conservan 90 días, bloqueados. Al pagar, regresan. | B y Luis |
| 25 | **Pocos candidatos al inicio.** | Si no hay selección del día, la empresa deja su búsqueda guardada y recibe un correo cuando llegue alguien. | B |

### Los raros y específicos

**Restaurantes**

| # | Tema | Recomendación | Decide |
|---|---|---|---|
| 26 | **Propinas.** "Ganas $15,000" puede ser $5,000 de sueldo y el resto propinas. | **Decidido:** "$12,000 al mes + propinas", solo en restaurantes. Ver [`VACANTES-POR-SECTOR.md`](VACANTES-POR-SECTOR.md). | B |
| 27 | **Día de prueba sin pago.** Es común en cocinas. | **Decidido: no se permite.** Va en los términos y como motivo de reporte. | B y A |
| 28 | **Cobrar uniforme, examen médico o curso** para entrar. | Cuenta como "me pidieron dinero". | A |

**Salud**

| # | Tema | Recomendación | Decide |
|---|---|---|---|
| 29 | **Cédula profesional falsa.** Una enfermera sin título es un riesgo para pacientes. | **Decidido:** "cédula declarada por el candidato" con enlace al registro de la SEP. Nunca decir "verificada" si no la revisamos. | A y B |
| 30 | **Guardias.** Los hospitales usan turnos de 12 horas que no caben en matutino, vespertino o nocturno. | **Decidido:** solo en salud. Detalle en `VACANTES-POR-SECTOR.md`, sección 2. | A, B y C |

**Escuelas**

| # | Tema | Recomendación | Decide |
|---|---|---|---|
| 31 | **Pago por hora clase.** Muchos maestros no ganan sueldo mensual. | **Decidido:** solo en escuelas. Detalle en `VACANTES-POR-SECTOR.md`, sección 4. | B |
| 32 | **Ciclo escolar.** Se contrata en verano para empezar en agosto. | Campo "fecha de inicio", para no parecer urgente. | B |

**Para todos**

| # | Tema | Recomendación | Decide |
|---|---|---|---|
| 33 | **Listas negras.** La ley prohíbe boletinar a trabajadores para que nadie los contrate. | **Decidido: la empresa no califica al candidato.** Si no le sirve a otra empresa ni se puede compartir, no se pregunta. Queda solo "No se presentó", dentro de ese proceso, y reportar una falta grave. | B |
| 34 | **Empleado que busca cambiarse dentro del mismo grupo.** Muy común en escuelas. | **Decidido:** se permite y su sede actual no se entera. Ver `EMPRESA-REGISTRO.md`, RF-112. | B y C |
| 35 | **Ocultarse del jefe** (tema 15) con organizaciones. | Al elegir "Hospital Jardín" se oculta de todas sus sucursales. | A |
| 36 | **Vacante confidencial.** El candidato ve "Empresa confidencial" en lugar del nombre. OCC la permite. | **Decidido: no se permite**, rompe nuestras reglas de seguridad. | B |
| 37 | **Sueldo antes o después de impuestos.** | **Decidido:** siempre antes de impuestos, y se dice junto al monto. | B |
| 38 | **Personas extranjeras.** Por ley, el 90% de la plantilla debe ser mexicana, con excepciones. | No pedir nacionalidad. Permitir solo "¿Tienes permiso para trabajar en México?". | Abogado |
| 39 | **Discapacidad.** | No preguntarla. La empresa puede marcar qué facilidades tiene el lugar, como rampa o elevador. | B |
| 40 | **Contratado que renuncia o no llega** en los primeros días. | Botón "Reabrir vacante" que recupera a los postulantes anteriores. | B |
| 41 | **Entrevistas que se mueven muchas veces.** | Tras 2 cambios, la app pide confirmar o cancelar. | B |
| 42 | **Nombre legal distinto al que usa la persona.** | Campo "¿Cómo te llamamos?". El nombre legal solo se usa al contratar. | A |
| 43 | **Familias que comparten celular o correo.** | Una cuenta por correo, pero el celular se puede repetir. Cambia RF-01. | A |
| 44 | **Contrataciones masivas,** como abrir un hospital con 80 plazas. | El tope actual es de 50 plazas por vacante. Permitir más con revisión de Luis. | B |

---

## 5. Fuentes
Consultadas el 16 de diciembre de 2026.

- Salario mínimo general 2027: https://basham.com.mx/gobierno-anuncia-el-incremento-al-salario-minimo-2027/
- Salarios mínimos por oficio 2027: https://siemprealdia.co/mexico/derecho-laboral/salarios-minimos-profesionales-2027/
- OCC, términos (sueldo mínimo, uso de CV, no es agencia): https://recluta.occ.com.mx/terminos-y-condiciones/
- LinkedIn Recruiter, recomendaciones diarias (hasta 25): https://business.linkedin.com/content/dam/me/business/en-us/talent-solutions/resources/pdfs/35596-rl-day-1-guide-r4v1.pdf
- Comisión Europea sobre TikTok (hallazgo preliminar): https://digital-strategy.ec.europa.eu/en/news/commission-preliminarily-finds-tiktoks-addictive-design-breach-digital-services-act
- Fotografía y discriminación en CV, México (Arceo-Gómez y Campos-Vázquez): https://ideas.repec.org/p/emx/ceedoc/2013-03.html
- Indeed, empresa matriz con límite compartido: https://ca.indeed.com/help/employers/articles/free-job-post-limit
- Indeed, una publicación por ubicación: https://ca.indeed.com/help/employers/articles/job-posting-integrity-and-duplicates
- Listas negras, LFT art. 133 fracción IX: https://idconline.mx/laboral/2018/03/14/ilegalidad-de-la-lista-negra-o-buro-laboral
- Propinas, LFT art. 346: https://mexico.justia.com/federales/leyes/ley-federal-del-trabajo/titulo-sexto/capitulo-xiv/
- Periodo de prueba, LFT art. 39-A: https://www.conceptosjuridicos.com/mx/conceptos/periodo-de-prueba/
- Consulta de cédulas, SEP: https://cedulaprofesional.sep.gob.mx
- Trabajadores extranjeros, LFT art. 7: https://www.conceptosjuridicos.com/mx/articulos/ley-federal-del-trabajo-articulo-7/
- Licencia del catálogo de códigos postales: https://github.com/Angle/mexico-postal-codes
- Apariencia en entrevistas en video: https://ifp.nyu.edu/2019/journal-article-abstracts/s0747563219301529/
