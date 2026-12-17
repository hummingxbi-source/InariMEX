# Empresa: registro, organización y qué puede hacer cada quien

**Estado:** propuesta del 16 de diciembre de 2026 a partir de las ideas de Juan Pablo. Lo **decidido** está marcado.
**Relacionado:** [`EMPRESA-SUCURSALES-Y-TALENTO.md`](EMPRESA-SUCURSALES-Y-TALENTO.md), [`SEGURIDAD-EMPRESAS.md`](SEGURIDAD-EMPRESAS.md), [`PREGUNTAS-EMPRESA.md`](PREGUNTAS-EMPRESA.md).

---

## 1. La regla que lo hace sencillo

**Nadie elige entre "empresa" y "organización".** La app pregunta algo que cualquiera sabe contestar:

> ¿Cuántos locales tiene tu empresa?  **Uno**  /  **Dos o más**

Por dentro, todos tienen una organización con al menos una sucursal. Quien contesta "Uno" nunca ve esas palabras. Así, crecer no obliga a empezar de nuevo: solo se agrega otra sucursal.

Square hace lo mismo: al abrir la cuenta crea sola la primera ubicación, y las demás se agregan después.

---

## 2. Los cinco caminos

### RF-110 Registro de empresa (M)

**Camino 1. Un solo local**
1. "Busco personal", correo, contraseña y código.
2. "¿Cuántos locales tiene tu empresa?" → **Uno**.
3. Nombre, sector, domicilio en el mapa y tus datos.
4. RFC, razón social y constancia.
5. Mientras la revisan, prepara su primera vacante.

**Camino 2. Dos o más locales**
1. Igual que el anterior, y contesta **Dos o más**.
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
4. Si nadie contesta en 3 días hábiles, la revisa Luis.

### ¿El dueño tiene que registrarse primero?
No. Pedir que el director de un hospital abra la cuenta la detendría semanas. Puede abrirla **cualquier persona autorizada**, como Recursos Humanos. "Dueño de la cuenta" significa quien la administra, no quien es dueño del negocio.

Si un encargado se adelanta y registra solo Neza, entra por el camino 1. Cuando después llegue la organización, **se unen las cuentas** si las dos partes aceptan. En el lanzamiento lo hace Luis.

### Casos que hay que cuidar

| Caso | Qué pasa |
|---|---|
| El invitado ya tiene cuenta de candidato con ese correo | Cada cuenta tiene un solo rol, así que usa su correo del trabajo. El mensaje lo explica. |
| El invitado usa Gmail | Se permite. El dueño confirma que lo conoce. |
| La invitación llegó al correo equivocado | Vence en 7 días y se puede cancelar. |
| Dos personas crean la misma organización el mismo día | El mismo RFC no se repite. A la segunda se le ofrece pedir acceso. |
| Un nombre muy parecido con otro RFC | No se bloquea: se marca para que Luis lo revise. |
| El dueño de la cuenta renuncia | Por eso puede haber dos dueños. Si no hay otro, Luis verifica al nuevo. |
| Contestó "Uno" por error | Usa el camino 4. No tiene que volver a registrarse. |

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
- El dueño puede apartar: "Neza, máximo 30 CV". Sin topes, gana quien llega primero.
- Cuando la bolsa está por acabarse, se le avisa al dueño, no a cada sucursal.
- Los límites se reinician cada mes y no se acumulan.
- Una sucursal extra se agrega al mismo plan, con su costo. 7shifts cobra así.

---

## 6. Fuentes
Consultadas el 16 de diciembre de 2026.

- Square, la primera ubicación se crea sola: https://squareup.com/help/us/en/article/5580-manage-multiple-locations-with-square
- 7shifts, agregar local o abrir otra cuenta: https://kb.7shifts.com/hc/en-us/articles/50286730306195-How-to-choose-between-adding-a-location-or-opening-a-new-7shifts-account
- Indeed, dueño, administradores y usuarios: https://www.indeed.com/hire/resources/howtohub/indeed-account-settings
- Indeed, pedir unirse a una cuenta: https://www.indeed.com/hire/resources/howtohub/create-an-indeed-account
