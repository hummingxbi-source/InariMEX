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

## 0. Lo nuevo del diseño (repaso rápido)

Con `empresa-nueva@prueba.test`, recién hecho el `db reset`:

1. **Cabecera:** en cada pantalla, arriba van la flecha, la barra con "2 de 4" y el título, con los volcanes completos abajo. Cambia el ancho de la ventana: no se cortan ni se deforman.
   - **Regresar:** en "Datos fiscales" toca la flecha. Vuelves a "Tu empresa" como paso 2, con lo que escribiste. Otra flecha y vuelves al paso 1; elige "Solo una" y sigues donde ibas. Cambia algo y guarda: sigues en "Datos fiscales", no en "Mis vacantes".
2. **Celular:** escribe `5512345678`, queda `55 1234 5678`. Escribe `7221234567`, queda `722 123 4567`. Borra un número de en medio: el cursor no salta al final.
3. **Errores:** deja el celular en 9 números y cambia de campo: vibra y dice qué falta. Agrega el que falta: el error se quita y sale la palomita.
4. **Marca:** abre la sección, escribe solo `x`, ciérrala y guarda. Se abre sola y marca el error.
5. **Subir:** arrastra una foto y luego prueba con el botón. Quítala, sube un PDF, recarga la página: sigue ahí. Un `.txt` y un archivo de más de 10 MB se rechazan.
6. **Cancelar:** en Chrome, F12, Red (Network), elige "3G". Sube una foto de varios MB y toca la X a la mitad: vuelve la zona para subir.
7. **En revisión:** al enviar sale la línea de etapas y la ficha "Lo que enviaste". "Descargar" baja tu constancia.
8. **Vacante:** en Condiciones pon "Desde" 15,000 y "Hasta" 12,000: marca el máximo. Baja "Desde" a 11,000: el error se quita solo. La tarjeta del final cambia mientras escribes.

## 1. Una sucursal, con correo de empresa

Entra con `empresa-nueva@prueba.test`.

1. "¿Para cuántas sucursales vas a contratar?": **Solo una**. Debe decir "Paso 1 de 4".
2. Deja vacío "Tu empresa" y guarda: marca cada campo. Escribe un celular con 9 números y pasa al siguiente campo: dice qué falta y vibra; complétalo y el error se quita solo. Llénalo con el nombre **Clínica de Prueba**. Abre "¿Tu sucursal es parte de una marca?".
3. Datos fiscales. Prueba estos RFC:
   - `ABC`: dice cuántos caracteres lleva.
   - `XAXX010101000`: dice que es genérico.
   - `HFJ010101AA1`: ya está registrado y ofrece pedir acceso.
   - `CPR010203AB1`: correcto.
4. Sube un archivo `.txt` como constancia: lo rechaza. Sube un PDF o una foto: se ve el avance. Quítalo, súbelo otra vez y toca **Guardar y salir**. Regresa con "Verificar mi empresa": todo sigue ahí.
5. Domicilio con código postal `64000`: dice que solo Ciudad de México y Estado de México. Usa `50000` y envía.
6. Debe decir "Estamos revisando tu empresa". Toca "Preparar una vacante", llénala y trata de publicarla: se queda en borrador.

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

Ya aprobada: publica la vacante. Luego toca el nombre de la empresa arriba, "Datos fiscales y sucursales" y "Agregar otra sucursal". Te pide nombre también para la primera, y la nueva queda "En revisión".

## 3. Varias sucursales

Crea una cuenta en `/registro` con "Busco personal" y un correo inventado que no sea Gmail, como `varias@miempresa.test`. El código llega a los correos de prueba.

1. Elige **Varias**. Después de "Tu empresa" te pide nombrar la primera sucursal y enseña cómo la verán los candidatos.
2. Datos fiscales con el RFC `VAR010203AB1`.
3. En "Tus sucursales" agrega otra. Prueba repetir el nombre: no deja.
4. Envía. "Preparar una vacante" ahora pregunta para qué sucursal es.

## 4. Correo personal: pide INE

Crea una cuenta con un correo inventado de `@gmail.com`. No se manda a internet: llega a los correos de prueba.

1. Debe decir "Paso 1 de **5**".
2. En el último paso sube solo el frente: pide el reverso.
3. Sube los dos y envía.

## 5. Equipo

1. `duena@prueba.test`: el inicio avisa que alguien pide entrar. En Equipo, acepta a Saúl como reclutador de Neza.
2. Sal y entra con `solicita@prueba.test`: ya está dentro y solo ve Neza.
3. `invitada@prueba.test`: ve la invitación de Hospital Ficticio Jardín. La acepta y entra directo.
4. `duena@prueba.test`: invita a otro correo, cancela la invitación, cambia a Nora a dos sucursales y quita a Raúl. Raúl (`reclutador@prueba.test`) debe perder el acceso.
5. `encargada@prueba.test`: en Equipo solo puede invitar reclutadores. En su perfil solo cambia puesto y celular.
6. `reclutador@prueba.test` (después de un `db reset`): no tiene Equipo. Si escribe `/empresa/equipo`, regresa al inicio.

## 6. Mi empresa ya está en InariMex

1. Con una cuenta nueva, toca "Mi empresa ya está en InariMex" y escribe `HFJ010101AA1`. Queda la solicitud pendiente.
2. Con otra cuenta nueva, registra una empresa y pon ese mismo RFC en datos fiscales. Toca "Es mi empresa, pedir acceso". Escribe primero un RFC que no exista: no debe perderse lo capturado.
3. `duena@prueba.test` rechaza con "No la conozco": la otra cuenta ve que no la aceptaron.

## 7. En todas

- A 360 px y en computadora: nada se sale de la pantalla.
- Solo con teclado: se llega a todos los botones.
- `candidata@prueba.test` escribiendo `/empresa/equipo`: regresa a su inicio.

## Qué no funciona todavía (es normal)

- No sale ningún correo de resultado, invitación ni solicitud (NT-32, NT-33 y NT-34, parte C).
- Aprobar, pedir corrección, rechazar y borrar INE y constancia: falta el panel (parte C).
- Planes y pagos: Fase 3.
