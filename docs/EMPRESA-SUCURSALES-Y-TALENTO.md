# Empresa: sucursales, usuarios, sueldos y recorrido de talento

**Estado:** requerimientos de la Parte B definidos con Juan Pablo el 16 de diciembre de 2026.
**Relacionado:** [`SEGURIDAD-EMPRESAS.md`](SEGURIDAD-EMPRESAS.md) (verificación, reportes, encuesta) y [`PREGUNTAS-EMPRESA.md`](PREGUNTAS-EMPRESA.md) (todas las preguntas y respuestas).

- **Decidido:** se construye así, salvo que Luis pida un cambio.
- **Propuesta:** no se programa hasta que alguien lo apruebe.

---

## 1. Empresa y sucursales

### La idea (decidido)
Una **empresa** es un RFC. De ella cuelgan sus **sucursales**. Cada sucursal trabaja por separado, pero todas pertenecen a la misma empresa.

```
Empresa (un RFC, una suscripción, una verificación)
├─ Sucursal Metepec    → sus vacantes, sus postulantes, sus usuarios
├─ Sucursal Toluca     → sus vacantes, sus postulantes, sus usuarios
└─ Sucursal Coyoacán   → sus vacantes, sus postulantes, sus usuarios
```

Quien tiene un solo local no ve la palabra "sucursal": la app crea una con su domicilio y no le pregunta nada más.

### RF-103 Sucursales (M)
| Qué es de la empresa | Qué es de cada sucursal |
|---|---|
| RFC, razón social, verificación | Nombre ("Metepec Centro"), domicilio y municipio |
| Logo, nombre comercial, descripción | Teléfono y persona de contacto |
| Plan, pagos y factura | Vacantes, postulantes y entrevistas |
| Dueño de la cuenta | Usuarios asignados |

Criterios de aceptación:

- Toda vacante pertenece a una sucursal. Su domicilio y municipio salen de ahí, sin volver a escribirlos.
- El candidato ve empresa y sucursal: "Clínica Santa Lucía · Metepec Centro".
- El domicilio de una sucursal nueva se revisa antes de citar entrevistas ahí (RN-28). El RFC no se vuelve a revisar.
- El dueño filtra por sucursal o ve todas juntas.
- Al cerrar una sucursal, sus vacantes se cierran y sus postulantes reciben aviso.
- Se puede mover una vacante a otra sucursal solo si no tiene postulantes.
- Los límites del plan (vacantes y perfiles) se comparten entre todas las sucursales.

**Franquicias:** si cada local tiene su propio RFC, son empresas distintas con el mismo nombre comercial. Cada una se verifica aparte.

### RF-104 Usuarios y permisos (M, sustituye a RF-07)
Nadie comparte contraseña. Dos roles para el lanzamiento (propuesta):

| Puede | Dueño | Reclutador |
|---|---|---|
| Ver y mover postulantes, agendar entrevistas | Todas las sucursales | Solo las suyas |
| Crear y editar vacantes | Sí | Solo en las suyas |
| Recorrer talento e invitar | Sí | Sí, gasta del límite de la empresa |
| Crear sucursales e invitar usuarios | Sí | No |
| Pagar, cambiar plan, ver facturas | Sí | No |
| Editar RFC y datos de verificación | Sí | No |

- El dueño invita por correo y elige una o varias sucursales. La invitación vence en 7 días.
- El dueño responde por quien invita: no se pide INE a cada reclutador.
- Cada acción guarda quién la hizo.
- Al quitar a alguien, pierde el acceso al instante y lo que hizo se conserva.
- Si el dueño se va, Luis verifica al nuevo (RF-96).

### Reportes cuando hay sucursales (propuesta, ajusta RF-100)
Un reporte de peligro pausa **la sucursal**. Si llega otro de una persona distinta, o si el problema es de toda la empresa, se pausa completa. Así un caso en un local no detiene a los demás.

### Para el diseño
- Selector de sucursal visible solo si hay más de una.
- Pantallas nuevas: lista de sucursales, crear o editar sucursal, usuarios, invitar usuario, aceptar invitación.
- La sucursal aparece en: publicar vacante, mis vacantes, bandeja, entrevistas.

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
- **"Por qué te la mostramos":** "Vive a 15 minutos, busca turno matutino y tiene 3 años en urgencias";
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

**Selección diaria, no infinita.** Hasta 25 personas al día por vacante, el mismo tope que documentó LinkedIn para sus recomendaciones. Al terminar: "Ya viste a todas las de hoy. Mañana te traigo más", con la opción de buscar a mano. Razones:

1. Al inicio habrá pocos candidatos: un recorrido infinito se acabaría el primer día y la app se vería vacía.
2. Da un motivo para volver mañana.
3. El desplazamiento infinito está bajo revisión: en febrero de 2026 la Comisión Europea lo señaló, de forma preliminar, como parte del diseño adictivo de TikTok. No nos obliga en México, pero marca hacia dónde va la regla.

**Lo que no hacemos:** urgencia falsa ("¡3 empresas lo están viendo!"), contadores inventados, esconder cuántos perfiles te quedan, avisos por cualquier cosa ni premios al azar.

### Qué se cobra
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
- **Sin foto en la tarjeta (recomendado).** Deslizar rápido invita a decidir por la cara. Un experimento en México envió CV iguales con fotos distintas y encontró discriminación contra mujeres de apariencia indígena. La foto se ve al abrir el CV completo.
- Nunca se muestra edad, estado civil, correo ni celular.
- Solo aparece quien aceptó ser visible (RN-05).
- El orden no siempre castiga a los nuevos: la selección diaria reserva lugar para perfiles recién llegados.
- Todo funciona con botones y teclado. Deslizar es un atajo, no la única forma.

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

---

## 5. Fuentes
Consultadas el 16 de diciembre de 2026.

- Salario mínimo general 2027: https://basham.com.mx/gobierno-anuncia-el-incremento-al-salario-minimo-2027/
- Salarios mínimos por oficio 2027: https://siemprealdia.co/mexico/derecho-laboral/salarios-minimos-profesionales-2027/
- OCC, términos (sueldo mínimo, uso de CV, no es agencia): https://recluta.occ.com.mx/terminos-y-condiciones/
- LinkedIn Recruiter, recomendaciones diarias (hasta 25): https://business.linkedin.com/content/dam/me/business/en-us/talent-solutions/resources/pdfs/35596-rl-day-1-guide-r4v1.pdf
- Comisión Europea sobre TikTok (hallazgo preliminar): https://digital-strategy.ec.europa.eu/en/news/commission-preliminarily-finds-tiktoks-addictive-design-breach-digital-services-act
- Fotografía y discriminación en CV, México (Arceo-Gómez y Campos-Vázquez): https://ideas.repec.org/p/emx/ceedoc/2013-03.html
