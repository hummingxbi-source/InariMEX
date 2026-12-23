# Probar la Fase 1 de empresa en tu computadora

Rama: `b/equipo-y-acceso` (trae toda la Fase 1 y el rediseño). Contraseña de todas las cuentas: `prueba-inarimex-local`.

## Preparar

```bash
git fetch && git checkout b/equipo-y-acceso
pnpm install
pnpm exec supabase start      # si ya estaba corriendo, no hace nada
pnpm exec supabase db reset   # aplica las tablas nuevas; borra lo que tengas en tu base LOCAL
pnpm dev
```

- App: http://localhost:5173
- Tablas y SQL (Supabase Studio): http://127.0.0.1:55323
- Correos de prueba: http://127.0.0.1:55324

Usa solo archivos de mentira: cualquier PDF o foto sirve de constancia o de INE. Para probar con dos cuentas a la vez, abre una en una ventana de incógnito. Para repetir todo desde cero, corre otra vez `db reset`.

## 0. Lo nuevo del rediseño (D-073 a D-077)

Necesitas internet en tu computadora para ver el mapa (los mosaicos vienen de OpenFreeMap a través del Worker). Para probar la constancia que se lee sola usa el PDF de mentira del repo: `apps/web/server/dominios/empresa/repositorios/fixtures/constancia-ficticia.pdf` (RFC `CPR010203AB1`). Si alguien te presta una constancia real, pruébala **sin subirla al repo**.

Con `empresa-nueva@prueba.test`, recién hecho el `db reset`:

1. **Registro sin menú.** En computadora: la noche a la izquierda con las 3 etapas, el porqué de cada dato y "Seguir después" / "Salir" abajo; a la derecha, la pregunta como único título. En celular: franja delgada con "Tu empresa · 1 de 3", la barra que termina en la colita y el botón principal pegado abajo mientras haces scroll.
2. **Etapa 1, Tu empresa.** "¿Para cuántas sucursales vas a contratar?" → **Solo una**. Luego "¿Cómo se llama tu negocio?": solo nombre, sector y la marca opcional. Ya no pide municipio, descripción, puesto ni celular.
3. **Etapa 2, Dónde contratas.** Código postal primero. Escribe `50000`, `Toluca` y una calle real de Toluca y sal del campo: el mapa dice "Buscando tu calle…" y vuela ahí. Mueve el mapa: el pin se levanta mientras lo mueves y al soltar dice "Tu sucursal quedó aquí". Prueba el botón de "Usar mi ubicación" (el navegador te pide permiso). Escribe una calle inventada: dice que no la encontró y te deja moverlo a mano.
4. **Etapa 3, Verificación.** Sube el PDF de mentira: se llenan solos RFC, razón social y código postal, y el título cambia a "Revisa lo que leímos de tu constancia". Cambia el RFC por `ABC010203XY1` y toca "Guardar y seguir": dice que tu constancia dice otro RFC. Regrésalo y sigue. Sube una foto en vez del PDF: no llena nada (es normal) y lo escribes a mano.
5. **Contacto.** "¿Cómo te contactamos?": puesto y celular. Con correo de empresa sigue directo a "Revisa y envía".
6. **Revisa y envía.** Todo junto por grupo, con "Cambiar" en cada uno. Toca "Cambiar" en Tu empresa, guarda y vuelve a seguir. "Enviar a revisión" lleva a "Estamos revisando tu empresa" con el zorro y la línea de tiempo.
7. **Panel.** Entra a `/empresa`: menú lateral en computadora; cambia el ancho a unos 900 px y ves el riel de íconos; a 390 px, la barra de abajo con 4 destinos y "Más" (abre una hoja desde abajo; se cierra tocando fuera o con Esc). El Inicio muestra lo que falta y el primer pendiente es el único botón naranja. Las vacantes ahora viven en "Vacantes".
8. **Regresar y seguir después.** A media etapa toca "Seguir después": te lleva al Inicio y la lista "Para empezar a contratar" sabe en qué ibas.
9. **Pantalla grande (D-100).** A 1440 px o más: en el domicilio los campos van a la izquierda y el mapa a la derecha; "Revisa y envía" muestra cuatro tarjetas numeradas, dos por renglón, con "Cambiar" junto a cada título. Con la ventana baja (unos 650 px de alto) el menú lateral cabe completo o se desplaza todo junto, sin barra a media columna.
10. **Vacante en borrador.** En "Revisar y publicar", sin estar verificada, solo aparece "Guardar como borrador": lleva a Vacantes con el aviso verde y la vacante en Borradores. Ya verificada aparecen "Publicar vacante" (naranja) y "Guardar como borrador".
11. **Correcciones de la hoja (D-101).** Repite las filas que marcaste Falla o Mejorar:
    - R-05 a R-10: el mapa ya debe mostrar calles. Sin internet, en su lugar dice "No pude cargar el mapa" y puedes guardar. Si "Usar mi ubicación" falla, el mensaje dice por qué (permiso, tiempo o ubicación apagada).
    - R-01: escribe un código incorrecto: el campo vibra y queda seleccionado.
    - R-13 y R-18: el RFC dice cuántos caracteres llevas y el celular cuántos dígitos faltan.
    - R-21: en Revisa y envía toca Cambiar, guarda y debes volver al resumen ("Guardar y volver al resumen"); arriba dice "Volver al resumen".
    - R-23: con Varias, debajo del nombre se ve cómo verán los candidatos cada sucursal, y luego sigue "Tu primera sucursal".
    - R-27, R-30 y R-32: tarjetas nuevas de rechazo, de vacante, de sucursal y de quien pide entrar.
    - R-29: en Revisar y publicar, "Borrar borrador" pide confirmar y te lleva a Vacantes.
    - R-35: quitar a alguien pide confirmar con botón rojo.
    - R-36: "Tus datos" se ven en gris; "Cambiar mis datos" abre el formulario.
12. **Tarjetas y bandeja (D-102).** En Vacantes, una activa tiene cabecera azul marino y un borrador borde punteado con "Borrar" (pide confirmar y te deja en Vacantes). En Postulantes, los estados son casillas con su número, sin barra para desplazar, también a 360 px.
13. **Varias sucursales al invitar (D-103).** Corre `pnpm exec supabase db reset` (hay migración nueva). Con `duena@prueba.test`, en Equipo → Invitar a alguien, elige Reclutador y marca dos sucursales; la invitación muestra las dos y quien la acepta entra a las dos. Lo mismo al aceptar a quien pide entrar.
14. **Lo de antes sigue igual:** celular con formato `55 1234 5678`, errores al salir del campo que se quitan al corregir, subir con avance real, cancelar a la mitad con red lenta.

## 1. Una sucursal, con correo de empresa

Entra con `empresa-nueva@prueba.test`.

1. **Solo una**. Deja vacío el nombre y guarda: marca nombre y sector. Llénalo con **Clínica de Prueba**. Abre "¿Tu sucursal es parte de una marca?".
2. Domicilio con código postal `64000`: dice que solo Ciudad de México y Estado de México. Usa `50000` y sigue.
3. Datos fiscales. Prueba estos RFC (sin subir constancia legible, para escribirlos a mano):
   - `ABC`: dice cuántos caracteres lleva.
   - `XAXX010101000`: dice que es genérico.
   - `HFJ010101AA1`: ya está registrado y ofrece pedir acceso.
   - `CPR010203AB1`: correcto.
4. Sube un archivo `.txt` como constancia: lo rechaza. Sube el PDF de mentira: se ve el avance y se llenan los datos. Quítalo, súbelo otra vez y toca **Guardar y salir**. Regresa desde el Inicio: todo sigue ahí.
5. Contacto con un celular de 9 números: dice qué falta. Complétalo.
6. En "Revisa y envía" toca **Enviar a revisión**. Debe decir "Estamos revisando tu empresa". Toca "Preparar una vacante", llénala y trata de publicarla: se queda en borrador.

## 2. Responder como InariMex (mientras no existe el panel)

En Studio, abre **SQL Editor**. Es solo para tu base local.

**Pedir corrección** (después entra otra vez: sale el motivo y se puede editar y reenviar):

```sql
with o as (update organizaciones set estado_verificacion = 'correccion_pedida'
           where nombre_comercial = 'Clínica de Prueba' returning id)
insert into verificaciones (organizacion_id, tipo, resultado, nota)
select id, 'resolucion', 'correccion_pedida', 'La razón social no coincide con la constancia.' from o;
```

**Rechazar** (sale el motivo y la fecha para volver a intentar, 30 días después). Hazlo cuando esté en revisión:

```sql
with o as (update organizaciones set estado_verificacion = 'rechazada'
           where nombre_comercial = 'Clínica de Prueba' returning id)
insert into verificaciones (organizacion_id, tipo, resultado, nota)
select id, 'resolucion', 'rechazada', 'El domicilio es una casa particular.' from o;
```

**Aprobar** (hazlo cuando esté en revisión; la última línea le da un plan de prueba para poder publicar):

```sql
update organizaciones set estado_verificacion = 'verificada' where nombre_comercial = 'Clínica de Prueba';
update organizacion_rfc set estado = 'verificado', verificado_en = now()
 where organizacion_id = (select id from organizaciones where nombre_comercial = 'Clínica de Prueba');
update sucursales set estado_verificacion = 'verificada'
 where organizacion_id = (select id from organizaciones where nombre_comercial = 'Clínica de Prueba');
update organizacion_plan set estado = 'prueba', vence_en = now() + interval '30 days'
 where organizacion_id = (select id from organizaciones where nombre_comercial = 'Clínica de Prueba');
```

Ya aprobada: publica la vacante. Luego, en el menú, **Sucursales** → "Agregar sucursal". Te pide nombre también para la primera (con su mapa), y la nueva queda "En revisión".

## 3. Varias sucursales

Crea una cuenta en `/registro` con "Busco personal" y un correo inventado que no sea Gmail, como `varias@miempresa.test`. El código llega a los correos de prueba.

1. Elige **Varias**. "¿Cómo se llama tu empresa?" pide el nombre general. Después te pide nombrar la primera sucursal, con su mapa, y enseña cómo la verán los candidatos.
2. En "¿Dónde están tus sucursales?" agrega otra. Prueba repetir el nombre: no deja.
3. Datos fiscales con el RFC `VAR010203AB1`, contacto y envía desde "Revisa y envía". "Preparar una vacante" ahora pregunta para qué sucursal es.

## 4. Correo personal: pide INE

Crea una cuenta con un correo inventado de `@gmail.com`. No se manda a internet: llega a los correos de prueba.

1. Después del contacto aparece "Confirma quién eres" (sigue siendo la etapa 3).
2. Sube solo el frente y sigue: pide el reverso.
3. Sube los dos, sigue y envía desde "Revisa y envía".

## 5. Equipo

1. `duena@prueba.test`: el inicio avisa que alguien pide entrar. En Equipo, acepta a Saúl como reclutador de Neza.
2. Sal y entra con `solicita@prueba.test`: ya está dentro y solo ve Neza.
3. `invitada@prueba.test`: ve la invitación de Hospital Ficticio Jardín. La acepta y entra directo.
4. `duena@prueba.test`: invita a otro correo, cancela la invitación, cambia a Nora a dos sucursales y quita a Raúl. Raúl (`reclutador@prueba.test`) debe perder el acceso.
5. `encargada@prueba.test`: en Equipo solo puede invitar reclutadores. En el menú no tiene Perfil ni Verificación; en "Tus datos" cambia puesto y celular. En Sucursales ve la suya sin poder editarla.
6. `reclutador@prueba.test` (después de un `db reset`): su menú solo tiene Inicio, Vacantes y Tus datos. Si escribe `/empresa/equipo` o `/empresa/sucursales`, regresa al inicio.

## 6. Mi empresa ya está en InariMex

1. Con una cuenta nueva, toca "Mi empresa ya está en InariMex" y escribe `HFJ010101AA1`. Queda la solicitud pendiente.
2. Con otra cuenta nueva, registra una empresa y pon ese mismo RFC en datos fiscales. Toca "Es mi empresa, pedir acceso". Escribe primero un RFC que no exista: no debe perderse lo capturado.
3. `duena@prueba.test` rechaza con "No la conozco": la otra cuenta ve que no la aceptaron.

## 7. En todas

- A 360 px, a 900 px (riel) y en computadora: nada se sale de la pantalla ni queda tapado por la barra de abajo.
- Solo con teclado: se llega a todos los botones.
- `candidata@prueba.test` escribiendo `/empresa/equipo`: regresa a su inicio.

## Qué no funciona todavía (es normal)

- No sale ningún correo de resultado, invitación ni solicitud (NT-32, NT-33 y NT-34, parte C).
- Aprobar, pedir corrección, rechazar y borrar INE y constancia: falta el panel (parte C).
- Planes y pagos: Fase 3.
- Postulantes, Entrevistas y Mensajes no están en el menú: llegan en la Fase 3, igual que el selector de sucursal del menú.
- En el panel de InariMex no se ve todavía el folio de la constancia para validarla con el QR del SAT (parte C).
