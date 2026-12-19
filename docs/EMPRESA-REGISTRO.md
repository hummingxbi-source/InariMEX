# Empresa: registro, organización y qué puede hacer cada quien

**Estado:** propuesta del 16 de diciembre de 2026 a partir de las ideas de Juan Pablo. Lo **decidido** está marcado.
**Relacionado:** [`EMPRESA-SUCURSALES-Y-TALENTO.md`](EMPRESA-SUCURSALES-Y-TALENTO.md), [`SEGURIDAD-EMPRESAS.md`](SEGURIDAD-EMPRESAS.md), [`PREGUNTAS-EMPRESA.md`](PREGUNTAS-EMPRESA.md).

---

## 1. La regla que lo hace sencillo

**Nadie elige entre "empresa" y "organización".** La app pregunta algo que cualquiera sabe contestar:

> ¿Para cuántos locales vas a contratar?  **Solo uno**  /  **Varios**

**Decidido por Juan Pablo (16 dic).** Así funciona:

| Quién entra | Contesta | Qué ve después |
|---|---|---|
| Dueña de una fonda | Solo uno | Registro normal |
| Encargada de Neza | Solo uno | Registro normal, más "¿Tu local es parte de una marca?" (opcional) |
| Recursos Humanos de todo Hospital Jardín | Varios | Nombre de la organización y sus sucursales |

La respuesta solo cambia las pantallas que siguen. Si alguien se equivoca, lo corrige después sin volver a registrarse.

**Por qué cambió la pregunta.** La primera versión era "¿Cuántos locales tiene tu empresa?". Juan Pablo notó el problema: la encargada de Neza diría "varios" aunque solo administra el suyo, y acabaría creando la organización completa. Preguntar para cuántos va a **contratar** lleva a cada quien a su camino.

Por dentro, todos tienen una organización con al menos una sucursal. Quien contesta "Solo uno" nunca ve esas palabras. Así, crecer no obliga a empezar de nuevo: solo se agrega otra sucursal.

Square hace lo mismo: al abrir la cuenta crea sola la primera ubicación, y las demás se agregan después.

---

## 2. Los caminos

### RF-110 Registro de empresa (M)

**Camino 1. Un solo local**
1. "Busco personal", correo, contraseña y código.
2. "¿Para cuántos locales vas a contratar?" → **Solo uno**.
3. Nombre, sector, domicilio en el mapa y tus datos. Hay una pregunta opcional: "¿Tu local es parte de una marca con más sucursales?". Si dice que sí, escribe la marca ("Hospital Jardín") y su sede ("Neza"). **No crea la organización**, solo ayuda a encontrarla después.
4. RFC, razón social y constancia.
5. Mientras la revisan, prepara su primera vacante.

**Camino 2. Varios locales**
1. Igual que el anterior, y contesta **Varios**.
2. Nombre general: "Hospital Jardín".
3. RFC, uno o varios.
4. Primera sucursal: nombre corto ("Neza") y domicilio. La app muestra cómo se verá: "Hospital Jardín Neza".
5. "¿Agregamos otra?" Puede hacerlo ahora o después.
6. Invita a los encargados, si quiere.

**Camino 3. Me invitaron**
1. Abre el enlace del correo: "Hospital Jardín te invita como encargado de Neza".
2. Pone su nombre y contraseña.
3. Entra directo a su sucursal. **No se le pide RFC ni INE.**

**Camino 4. Abrí otra sucursal (idea de Juan Pablo)**

Empezó con un local y creció. Hay dos entradas:
- Un botón siempre disponible: **"¿Abriste otra sucursal?"**
- Un aviso cuando hace falta: si en una vacante pone un domicilio distinto, la app pregunta "¿Es una sucursal nueva?".

Entonces:
1. Confirma el nombre general. Ya viene escrito el actual.
2. Pone un nombre corto a la sucursal que ya tenía y a la nueva.
3. Ve si su plan la incluye o cuánto costaría, **antes** de confirmar.
4. Se revisa solo el domicilio nuevo, y el RFC si es otro.

No se pierde nada: vacantes, postulantes y usuarios se quedan en la primera sucursal.

**Camino 5. Mi empresa ya está registrada**

Alguien de Neza intenta registrarse y Hospital Jardín ya existe. Se detecta por el RFC o por el dominio del correo.
1. La app dice: "Hospital Jardín ya está en InariMex. Pide que te den acceso".
2. Con un botón se manda la solicitud al dueño de la cuenta. No se muestra quién es.
3. El dueño acepta y elige sucursal y rol.
4. Si el dueño no contesta, la app le recuerda al día 1 y al día 3. Es **su** responsabilidad, no de InariMex.
5. Después del día 3, la solicitud aparece en el panel de Luis como **prioridad baja**: sin correo, sin plazo y debajo de empresas por verificar y reportes. Solo sirve para casos como un dueño que ya no trabaja ahí (decidido).

### ¿El dueño tiene que registrarse primero?
No. Pedir que el director de un hospital abra la cuenta la detendría semanas. Puede abrirla **cualquier persona autorizada**, como Recursos Humanos. "Dueño de la cuenta" significa quien la administra, no quien es dueño del negocio.

### Camino 6. Unir una sucursal que ya estaba registrada (idea de Juan Pablo)

Neza se registró sola y después llega quien administra todo Hospital Jardín. **Juntar las cuentas es responsabilidad del dueño de la organización**, no de cada sede.

1. El dueño crea su organización y Luis la verifica.
2. La app le muestra las sedes sueltas que parecen suyas, por RFC, dominio del correo o marca: "Encontramos Hospital Jardín Neza. ¿Es tuya?".
3. El dueño manda la invitación y **Neza acepta** (decidido). Su administrador pasa a ser encargado de Neza.
4. Si Neza no contesta o se niega, el dueño pide ayuda a Luis.

Por qué Neza tiene que aceptar: si bastara con decir "es mía", cualquiera podría quedarse con las vacantes y los CV de otra empresa.

| Al unirse | Qué pasa |
|---|---|
| Vacantes, postulantes y entrevistas | Siguen igual, dentro de Neza |
| Plan que Neza ya pagó | Se abona solo, en proporción a los días que le quedaban (decidido). No se devuelve dinero: queda como saldo a favor |
| Prueba gratis | No se repite |
| Reportes y encuestas de Neza | Se quedan con Neza. Unirse no borra un mal historial |
| Quién ve los CV | También el dueño de la cuenta. Si el RFC es distinto, se avisa a los postulantes antes (Abogado) |

**¿Y si el dueño nunca llega?** Las sedes pueden seguir separadas. Cada una paga su plan, así que no nos perjudica.

**Dos sedes sueltas con el mismo RFC.** Metepec se registra con el RFC que ya usó Neza y no hay organización. Se le pregunta "¿Es otra sede de la misma empresa?". Si dice que sí, se permite, Luis la revisa y comparten **una sola prueba gratis** (decidido). Sin esta regla, una cadena podría tener una prueba gratis por sede.

### Salirse de la organización
Si una sede se vende o se separa, el dueño la da de baja. Sus vacantes se cierran avisando a los postulantes, y los CV se quedan con la organización original (decidido): la gente se postuló a Hospital Jardín, no a quien lo compró. El nuevo dueño se registra aparte.

### Casos que hay que cuidar

| Caso | Qué pasa |
|---|---|
| El invitado ya tiene cuenta de candidato con ese correo | Cada cuenta tiene un solo rol, así que usa su correo del trabajo. El mensaje lo explica. |
| El invitado usa Gmail | Se permite. El dueño confirma que lo conoce. |
| La invitación llegó al correo equivocado | Vence en 7 días y se puede cancelar. |
| Dos personas crean la misma organización el mismo día | Dos organizaciones no pueden tener el mismo RFC. A la segunda se le ofrece pedir acceso. |
| Un nombre muy parecido con otro RFC | No se bloquea: se marca para que Luis lo revise. |
| El dueño de la cuenta renuncia | Por eso puede haber dos dueños. Si no hay otro, Luis verifica al nuevo. |
| Contestó "Solo uno" por error | Usa el camino 4. No tiene que volver a registrarse. |

---

## 3. Quién hace qué

**Reclutar no es un rol aparte (corrige la versión anterior).** El dueño y el encargado también reclutan. El rol de reclutador es **opcional**, para cuando hay alguien más a quien no se le quiere dar todo el control.

| | Dueño de la cuenta | Encargado de sucursal | Reclutador (opcional) |
|---|---|---|---|
| **Para quién es** | Director o Recursos Humanos general | Gerente o director de un local | Quien ayuda a revisar personas |
| **Dónde actúa** | Todas las sucursales | La suya, o varias | La suya, o varias |
| Ver postulantes, moverlos y agendar | Sí | Sí | Sí |
| Recorrer talento e invitar | Sí | Sí | Sí |
| Preparar una vacante | Sí | Sí | Sí, como borrador |
| **Publicar, pausar o cerrar vacantes** | Sí | Sí | No |
| **Invitar o quitar reclutadores** | Sí | En su sucursal | No |
| **Crear sucursales y nombrar encargados** | Sí | No | No |
| **Pagar, cambiar plan, RFC y facturas** | Sí | No | No |

Ejemplos:
- **Restaurante con un local:** una sola persona, el dueño, hace todo.
- **Escuela con 3 planteles:** Recursos Humanos es dueño y cada director es encargado.
- **Hospital grande:** dueño, un encargado por sede y dos reclutadores por sede.

---

## 4. Dentro de la organización

### Qué se puede hacer
- Ver todas las sucursales juntas o entrar a una.
- Comparar: vacantes abiertas, postulantes sin revisar y contratados por sucursal.
- Publicar el mismo puesto en varias sucursales de una vez.
- Nombrar encargados y mover usuarios entre sucursales.
- Poner un tope de CV por sucursal.
- Cambiar logo y descripción para todas.

### Qué no se puede hacer
- Una sucursal no ve postulantes, notas ni entrevistas de otra.
- Un encargado no ve cuánto se paga.
- No se cierra una sucursal con procesos abiertos sin avisar antes a los postulantes.
- No se cambia el RFC ni un domicilio sin que se revise.
- No se borra el historial.

### El caso del empleado que quiere cambiarse de sede (decidido: se protege)
Un médico trabaja en Neza y se postula a una vacante de Metepec. Si su jefe en Neza se entera, puede tener problemas.

No hay que administrar nada extra: como cada sucursal solo ve lo suyo, **Neza no se entera**. El único que ve todo es el dueño de la cuenta, y la app se lo aclara al candidato antes de postularse: "Esta vacante es de Hospital Jardín. Quien administra la cuenta general puede ver tu postulación".

---

## 5. Plan compartido, con un ejemplo

La organización paga **un solo plan** y todas las sucursales toman de la misma bolsa. Los números son inventados para explicarlo; los reales los define Luis.

> **Hospital Jardín** tiene un plan con 10 vacantes, 60 CV al mes y 3 sucursales.
>
> | | Vacantes | CV abiertos |
> |---|---|---|
> | Neza | 5 | 35 |
> | Metepec | 3 | 20 |
> | **Quedan para todas** | **2** | **5** |

- Si Neza y Metepec abren el CV de la misma persona en el mismo mes, cuenta **una vez**.
- Los postulantes propios nunca cuentan.
- Cuando la bolsa llega al 80%, se le avisa al dueño, no a cada sucursal.
- Los límites se reinician cada mes y no se acumulan.
- Una sucursal extra se agrega al mismo plan, con su costo. 7shifts cobra así.

### RF-113 Repartir el plan entre sucursales (S, idea de Juan Pablo)

El dueño elige cómo se usa la bolsa:

| Modo | Cómo funciona |
|---|---|
| **Compartido** (así empieza) | Todas toman de la misma bolsa |
| **Repartido** | El dueño escribe cuánto le toca a cada una. Lo que no reparte queda como reserva |

Reglas:
- Lo repartido no puede sumar más que el plan.
- Se puede cambiar a medio mes, pero no por debajo de lo que una sede ya usó.
- Una sede sin saldo puede tocar "Pedir más", y el dueño decide.
- Si una sede se da de baja, lo que no usó regresa a la reserva.
- Con una sola sucursal, esta pantalla no existe.

### ¿El plan más alto aplica a todas las sucursales?
Sí, aplica a todas. **Y sí nos afecta si dice "ilimitado":**

1. **Ingreso.** Una cadena de 40 pagaría lo mismo que una de 2.
2. **Trampa.** Tres restaurantes de dueños distintos podrían registrarse como "sucursales" para pagar un solo plan.
3. **Datos.** Una cuenta podría abrir y descargar los CV de toda la base.

**Decidido: no se vende "ilimitado".** El límite crece con las sucursales que se pagan. Con números inventados:

> Plan grande: 5 sucursales y 200 CV al mes. Cada sucursal extra cuesta más y **suma 30 CV** a la bolsa.

- Para cadenas muy grandes, plan a la medida que cotiza Luis.
- Toda sucursal nueva se revisa: domicilio real, y la misma marca o el mismo RFC. Eso frena la trampa del punto 2.
- Aunque el plan sea grande, hay un tope diario de CV abiertos por usuario y un aviso a Luis si alguien abre muchos de golpe (C).

### RF-114 Planes para organizaciones (M, idea de Juan Pablo; LUIS define montos)

| Plan | Para quién | Cómo crece |
|---|---|---|
| **Un local** | Quien contrata para un solo lugar | Más vacantes o CV al subir de plan |
| **Organización** | Dos sucursales o más | Incluye algunas; cada extra cuesta y suma CV |
| **A la medida** | Cadenas muy grandes | Lo cotiza Luis |

Cómo se evitan las trampas:

| Trampa | Qué la frena |
|---|---|
| Una cadena paga "Un local" y publica para todas sus sedes | Con ese plan, las vacantes solo salen del domicilio verificado. Al poner otro, la app pregunta si es una sucursal nueva |
| Varios negocios fingen ser una organización | Cada sucursal se revisa: misma marca o mismo RFC |
| Agregar una sucursal, gastar sus CV y quitarla | Los CV extra se suman cuando la sucursal queda pagada, y quitarla aplica hasta el siguiente mes |
| Varias sedes, varias pruebas gratis | Una sola por RFC y por organización |
| Todos usan el mismo usuario | Tope diario de CV por usuario |

Al abrir la segunda sucursal, se paga solo la diferencia entre planes y se ve el monto antes de confirmar.

Cobrar por sucursal es común: 7shifts y Homebase lo hacen. También existe el "ilimitado": elempleo, en Costa Rica, lo ofrece, pero con un máximo de 4 usuarios.

---

## 6. Cambio de sede dentro de la misma organización

### RF-112 Cambio de sede (S, idea de Juan Pablo)
Pasa seguido en escuelas: un profesor vive más cerca de otro plantel, o en otro plantel falta alguien de su materia.

- Cualquiera puede postularse a otra sede, y **su sede actual no se entera**.
- Al postularse, puede marcar si quiere: "Ya trabajo en otra sede de Hospital Jardín". Solo lo ven la sede a la que se postula y el dueño de la cuenta.
- La empresa puede marcar una vacante como "También para quienes ya trabajan aquí".
- La app nunca le avisa al jefe actual. Eso lo platica la persona.
- Si lo contratan, cuenta como cambio de sede y no como contratación nueva, para no inflar las métricas.

---

## 7. Fuentes
Consultadas el 16 de diciembre de 2026.

- Square, la primera ubicación se crea sola: https://squareup.com/help/us/en/article/5580-manage-multiple-locations-with-square
- 7shifts, agregar local o abrir otra cuenta: https://kb.7shifts.com/hc/en-us/articles/50286730306195-How-to-choose-between-adding-a-location-or-opening-a-new-7shifts-account
- Indeed, dueño, administradores y usuarios: https://www.indeed.com/hire/resources/howtohub/indeed-account-settings
- Indeed, pedir unirse a una cuenta: https://www.indeed.com/hire/resources/howtohub/create-an-indeed-account
- Homebase y 7shifts, cobro por local: https://joinhomebase.com/7shifts
- elempleo, plan con CV ilimitados y 4 usuarios: https://www.elempleo.com/cr/cross/productos-servicios/plan-basico
