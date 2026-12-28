# Manual de operación

Qué hacer cuando algo sale mal: una llave filtrada, datos expuestos, la app caída o la base dañada (RNF-22, RNF-55, ARQUITECTURA 9.6).

> **El repo es público.** Aquí no van teléfonos, llaves, enlaces privados ni detalles de un incidente abierto. Los teléfonos están en el grupo del equipo.

**Todavía no hay staging ni producción.** Lo marcado con 🔶 se escribió con la documentación oficial y falta ensayarlo ahí. La lista completa está en la sección 7.

## 1. Los primeros 15 minutos

1. **Avisa a Curiel y al grupo**, por llamada si es grave. No esperes a estar seguro.
2. **Anota la hora** y qué viste. Guarda capturas y registros **antes** de cambiar algo.
3. **Detén el daño** con la tabla. Primero se detiene, después se investiga.
4. **Una persona dirige** y otra anota cada paso con su hora. Dirige Curiel; si no contesta en 10 minutos, dirige quien avisó.
5. **No borres nada** para "limpiar": los registros son la evidencia.

| Qué pasa | Gravedad | Ve a |
|---|---|---|
| Se filtró una llave o contraseña | Alta | Sección 2 |
| Alguien vio datos que no eran suyos | Alta | Sección 3 |
| Se borraron o dañaron datos | Alta | Sección 4 |
| La app no abre o falla para todos | Alta | Sección 5 |
| Una cuenta o empresa hace fraude | Media | Suspéndela en `/admin/usuarios` o en la página de la empresa |
| Llegó el correo "Algo está fallando" | Normal | Mira dónde en `/admin/salud`; el detalle está en los registros del Worker |
| Falla una sola pantalla | Normal | Arréglalo en una rama, con su PR |

## 2. Se filtró una llave

Borrar el commit **no** sirve: el repo es público y la llave ya se pudo copiar. Hay que cambiarla.

**Orden:** (1) cierra la fuga, (2) crea la llave nueva, (3) ponla en el Worker, (4) comprueba que la app funciona, (5) apaga la vieja. Si alguien ya la está usando, apaga la vieja primero aunque la app se caiga un rato.

| Llave | Qué permite a quien la tenga | Cómo se cambia | Qué notan los usuarios |
|---|---|---|---|
| `SUPABASE_LLAVE_SERVICIO` | **Leer y cambiar todo**, sin RLS | Supabase, *Settings > API Keys*: crea una llave secreta nueva y borra la vieja | Nada |
| `SESION_SECRETO` | Leer y fabricar cookies de sesión | Genera otro con `openssl rand -base64 32` | Todos vuelven a entrar |
| `RESEND_LLAVE` | Mandar correos a nuestro nombre | Resend: crea otra y borra la vieja | Los correos se atrasan unos minutos |
| `RESEND_WEBHOOK_SECRETO` | Hacer que dejemos de escribirle a quien quiera | Resend, *Webhooks*: cambia el secreto de firma | Nada |
| `TURNSTILE_SECRETO` | Saltarse la revisión de robots | Cloudflare, *Turnstile*: cambia el secreto del widget | Nada |
| `SUPABASE_LLAVE_PUBLICA` | Poco: RLS sigue protegiendo | Igual que la de servicio | Nada |
| Contraseña de la base | **Todo**, sin RLS | Supabase, *Settings > Database* | Nada: la app no la usa |
| Cuenta de Cloudflare, Supabase, GitHub o Resend | **Todo lo de esa cuenta** | Cambia la contraseña, cierra sus sesiones, revisa el segundo factor y los tokens, y cambia todas las llaves que se veían ahí | Depende |

Poner una llave en el Worker (la publica al momento) 🔶:

```powershell
pnpm --filter web exec wrangler secret put SUPABASE_LLAVE_SERVICIO --env produccion
```

**Cuidados:**
- **Si la llave de servicio empieza con `eyJ`**, es de las antiguas. Se apagan las dos juntas (pública y servicio) y además hay que revocar el *JWT secret* anterior; si no, la filtrada sigue sirviendo. No las vuelvas a encender.
- **Después de cambiar una llave, no regreses el Worker a una versión anterior** sin revisar sus secretos: la documentación de Cloudflare no aclara si vuelve el valor viejo.
- **Si se filtró `SUPABASE_LLAVE_SERVICIO`, `SESION_SECRETO` o la contraseña de la base**, trátalo también como datos expuestos (sección 3) y cierra todas las sesiones:

```sql
delete from auth.sessions;
```

La base deja de contestarles al momento (D-165). Pedir archivos directo a Supabase Storage puede seguir hasta 1 hora más (`jwt_expiry`).

## 3. Se expusieron datos personales

**La ley pide avisar.** El artículo 19 de la [LFPDPPP vigente](https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf) (publicada el 20 de marzo de 2025, última reforma del 14 de noviembre de 2025) dice que las vulneraciones que afecten de forma significativa los derechos patrimoniales o morales de las personas se les informan **de forma inmediata**, para que puedan defenderse. Lo hace el responsable de los datos. Si es "significativa", lo decide Luis con su abogado, no nosotros; nuestro trabajo es darle los hechos el mismo día.

1. **Cierra la fuga** y anota la hora.
2. **Averigua a quién y qué.** Lo que hizo cada quien está en `/admin/bitacora`; ahí se ve quién abrió un documento o exportó una lista. Completa con los registros del Worker y de Supabase.
3. **Clasifica lo expuesto.** Lo más delicado: INE, constancias fiscales, domicilio, teléfono y CV.
4. **Avisa a Luis el mismo día** con: qué pasó, desde cuándo, cuántas personas, qué datos y qué ya se hizo.
5. **Avisa a los afectados por correo** cuando Luis apruebe el texto. A cada quien solo lo suyo; nunca con copia a los demás.
6. **Escribe el cierre** (sección 6).

Borrador del aviso, **pendiente de revisión legal**:

> **Asunto:** Un aviso importante sobre tus datos en InariMex
>
> Hola, [nombre]:
>
> El [fecha] detectamos que [qué pasó, en una frase]. Esto incluyó estos datos tuyos: [lista exacta].
>
> **Qué hicimos:** [medidas]. **Qué te recomendamos:** [por ejemplo, cambiar tu contraseña y desconfiar de quien te pida dinero o documentos a nombre de InariMex].
>
> InariMex nunca te cobra por postularte. Si tienes dudas, escríbenos a [correo de contacto, falta P-10].

## 4. Restaurar la base

**Meta (RNF-22):** perder como máximo 24 horas de datos (1 hora si se contrata recuperación a un punto en el tiempo) y volver en menos de 4 horas.

**Antes de decidir, ten en cuenta:**
- **Todo regresa a la hora del respaldo.** Se pierde lo que se hizo después. Si el daño es pequeño, es mejor corregir esos renglones.
- **Los archivos no vienen en el respaldo.** Fotos, logos, constancias e INE viven en Storage, y el respaldo solo guarda su lista. Solo regresan si hay una copia aparte (abajo, "Los archivos").
- **La app queda fuera de servicio** mientras se restaura.
- El plan Pro de Supabase guarda los últimos 7 días.

### Pasos 🔶

1. **Avisa** a Luis y al grupo. Elige el respaldo: el último **anterior** al daño.
2. **Detén las tareas programadas:** en Cloudflare, el Worker `inarimex-app`, *Settings > Triggers*, quita los Cron. Así no salen correos a medio camino.
3. **Guarda lo que se va a perder.** Exporta el resultado a CSV; tiene datos personales, así que no va al repo ni al grupo:

   ```sql
   select * from public.auditoria where ocurrio_en > '2027-01-31 03:00-06' order by id;
   ```

4. **Restaura** en Supabase, *Database > Backups*.
5. **Corre `analyze;`** en el editor de SQL. Sin eso, la base recién llenada elige mal cómo buscar y algunas pantallas tardan 15 veces más (D-163).
6. **Antes de abrir**, cancela los correos que ya habían salido y volvieron a quedar pendientes:

   ```sql
   update public.correo_outbox set estado = 'cancelado', terminado_en = now()
    where estado in ('pendiente', 'enviando');
   ```

7. **Repite lo que protege a las personas**, con el CSV del paso 3:
   - `cuenta.borrar` y `empresa.borrar`: **quien borró su cuenta volvió a aparecer.** Bórrala otra vez.
   - `cuenta.estado` y `seguridad.cambiar`: vuelve a suspender o pausar a quien lo estaba.
   - `identificacion.borrar` y `constancia.borrar`: comprueba que el archivo siga borrado.
   - Las bajas de correos hechas después del respaldo se pierden y no quedan en la bitácora.
8. **Regresa los archivos** que falten, si hay copia (abajo). Después del paso 7, para que no vuelva lo de una cuenta borrada.
9. **Comprueba:** `/api/salud` responde `ok`; entran un candidato, una empresa y un administrador; se ven vacantes, y `pnpm exec supabase migration list --remote` coincide con el repo.
10. **Vuelve a poner los Cron** publicando la misma versión y revisa que salga un correo de prueba.
11. **Avisa** qué horas se perdieron y escribe el cierre (sección 6).

### Los archivos

**Todavía no hay copia de producción:** falta decidir dónde se guarda (sección 12). El guion ya funciona:

```powershell
pnpm respaldo:archivos copiar C:\respaldos\inarimex
```

```powershell
pnpm respaldo:archivos comprobar C:\respaldos\inarimex
```

```powershell
pnpm respaldo:archivos regresar C:\respaldos\inarimex
```

- **Contra qué base:** la de `SUPABASE_URL` y `SUPABASE_LLAVE_SERVICIO` del entorno; si no están, la local. Esa llave lo puede todo: no la escribas en un archivo ni la dejes en la terminal.
- **La copia tiene datos personales.** Va en un disco cifrado, nunca en el repo, en OneDrive ni en el grupo.
- **Se copia todo menos las identificaciones,** que se borran al terminar la revisión.
- **Si se perdieron archivos, no corras `copiar`** hasta haberlos regresado: a los 7 días de faltar, salen de la copia.
- **`regresar` no pisa nada:** solo sube lo que falta y la base todavía usa. Las evidencias de un reporte cerrado pueden volver; la limpieza diaria las borra otra vez.

Para probar los tres pasos en tu base local, con un archivo inventado que se borra al final:

```powershell
pnpm respaldo:archivos ensayo
```

### Ensayo

```powershell
pnpm ensayo:restaurar
```

Copia tu base **local**, la restaura en un contenedor nuevo y sin red, y compara renglones, políticas, permisos, funciones, disparadores, reglas e índices. Solo lee tu base y al final borra el contenedor. Tarda menos de un minuto y necesita Docker con Supabase local encendido.

No prueba el botón de restaurar de Supabase: eso se ensaya en staging **antes del 11 de febrero**.

| Fecha | Dónde | Resultado | Quién |
|---|---|---|---|
| 23 dic 2026 | Local | Todo igual: 87 tablas, 143 políticas y 201 funciones, en 36 segundos | Curiel, con Claude |
| 27 dic 2026 | Local, los archivos | Copia, comprueba y regresa bien | Curiel, con Claude |
| Pendiente | Staging | | |

## 5. La app está caída

1. Abre `https://app.inarimex.com/api/salud`.
   - **No responde:** revisa [Cloudflare](https://www.cloudflarestatus.com) y el último despliegue.
   - **Responde `ok` pero las pantallas fallan:** revisa [Supabase](https://status.supabase.com) y los registros del Worker. `/api/salud` no revisa la base; `/api/salud/completa` sí: `base` en `false` es Supabase, y `tareas` en `false` es que las tareas programadas se detuvieron (D-174).
2. **Si empezó con un despliegue, regresa a la versión anterior** 🔶:

   ```powershell
   pnpm --filter web exec wrangler versions list --name inarimex-app
   ```

   ```powershell
   pnpm --filter web exec wrangler rollback --name inarimex-app
   ```

3. **Regresar el Worker no regresa la base.** Si ese despliegue traía una migración, no la borres: corrige con una migración nueva.
4. Si lo caído es de Cloudflare o Supabase, avisa en el grupo y espera. No cambies configuración a ciegas.

## 6. Cierre

En los dos días siguientes, quien dirigió escribe media página: qué pasó y a qué hora, a quién afectó, cómo se detuvo, por qué pudo pasar y qué cambia para que no se repita, con responsable y fecha. Se busca la causa, no un culpable.

Va en un documento privado del equipo. Al repo solo llegan el arreglo, su prueba y, si cambió una regla, su nota en `DECISIONES.md`, cuando el hueco ya esté cerrado.

## 7. Ensayo de la búsqueda de talento

```
pnpm ensayo:busqueda
```

Crea 50,000 perfiles inventados en tu base **local**, mide `buscar_talento` con varios filtros y deshace todo. Tarda alrededor de un minuto y termina con error si algo pasa de 800 ms (RNF-13). No corre en el CI. Una computadora no es producción: sirve para encontrar consultas lentas, no para prometer tiempos.

| Fecha | Dónde | Resultado | Quién |
|---|---|---|---|
| 27 dic 2026 | Local | **No cumple al buscar por palabra:** p95 de 3.7 a 6.1 s. Lo demás, 305 ms o menos. Arreglo medido: 66 ms (D-157) | Curiel, con Claude |
| Pendiente | Staging | | |

## 8. Ensayo de la respuesta del servidor

```powershell
pnpm ensayo:respuesta
```

Compila la app, llena tu base **local** con 2,000 vacantes y 300 postulantes inventados, pide 31 pantallas y 3 escrituras 20 veces cada una y borra lo que creó. Tarda unos 2 minutos y termina con error si algo falla o pasa del tope: 300 ms al leer y 600 ms al escribir (RNF-12). Cierra antes `pnpm dev`. Si lo cortas a la mitad, vuelve a correrlo: empieza borrando lo que dejó. Si algo falla, el error se queda anotado en `/admin/salud` de tu app local.

| Fecha | Dónde | Resultado | Quién |
|---|---|---|---|
| 27 dic 2026 | Local | 29 de 31 pantallas y las 3 escrituras cumplen. **Fallan** la lista con 300 postulantes y las vacantes después de la número 100 (D-163) | Curiel, con Claude |
| Pendiente | Staging | | |

## 9. Ensayo de carga

Mucha gente a la vez: unas navegan y otras se postulan (RNF-21). Termina con error si algo falla, si una postulación no se guarda o si pasa del tope: 300 ms al leer y 600 ms al postularse.

**En local**, para probar el ensayo y encontrar errores. Una computadora no dice cuánta gente aguanta la app publicada. Deja la app compilada corriendo en otra terminal:

```powershell
pnpm --filter @inarimex/web preview --port 5173
```

```powershell
pnpm ensayo:carga
```

**En staging**, antes de lanzar. El ensayo se niega si la app dice que es producción.

1. Avisa al equipo: mientras corre, staging va a estar lento y con vacantes inventadas.
2. Usa el mismo tamaño de base que va a tener producción. Si no, el resultado no sirve.
3. Pon `SUPABASE_URL`, `SUPABASE_LLAVE_PUBLICA`, `SUPABASE_LLAVE_SERVICIO` y `SESION_SECRETO` **de staging** como variables de tu terminal. Nunca las escribas en un archivo del repo, y cierra la terminal al terminar.
4. Corre, con la dirección de staging:

   ```powershell
   pnpm ensayo:carga --url https://DIRECCION-DE-STAGING --personas 2000 --postulaciones 200 --minutos 5
   ```

5. Mientras corre, mira en Supabase el procesador y las conexiones de la base: es lo que se llena primero (RNF-23).
6. Anota el resultado aquí abajo.

Toma en cuenta:

- **Borra lo que creó** al terminar, también con Ctrl + C. Si se cortó de golpe, vuelve a correrlo: empieza borrando lo que quedó.
- **Correos:** cada postulación manda uno, a una dirección de prueba de Resend. No rebotan, pero gastan la cuota: 1,000 en cinco minutos. Para no gastarla, corre el ensayo sin la llave de Resend en staging.
- **Espera 5 minutos entre ensayos.** Supabase limita cuántas cuentas entran desde una misma conexión.
- **En staging no mide la bienvenida ni `/empleos`:** limitan por conexión, y todo el ensayo sale de una. Tampoco mide imágenes ni JavaScript, que entrega Cloudflare sin tocar el servidor.
- Las 2,000 personas comparten 25 cuentas de candidato y 4 de empresa, para que ninguna pase del tope por persona (D-170). Con 2,000 cuentas distintas la base trabaja un poco más.

| Fecha | Dónde | Resultado | Quién |
|---|---|---|---|
| 28 dic 2026 | Local, 100 personas y 20 postulaciones por minuto | Cumple: cero errores, p95 de 248 ms o menos | Curiel, con Claude |
| 28 dic 2026 | Local, 600 y 100 | Cero errores y todas guardadas, pero lento: p95 de hasta 10 s. Se llena el servidor local, que es un solo proceso; la base iba a 42% de un núcleo | Curiel, con Claude |
| Pendiente | Staging, 2,000 y 200 | | |

## 10. Dependencias y llaves al día

### Dependencias

GitHub las revisa en cada PR y cada lunes (`.github/workflows/dependencias.yml`). Dependabot abre los PR para subir de versión. El plazo cuenta desde que aparece el aviso:

| Falla | Plazo para corregirla |
|---|---|
| Crítica o grave (*critical*, *high*) | 7 días. Si ya la están aprovechando y nos afecta, el mismo día |
| Las demás | 30 días |

**Cuando falla la revisión:**

1. Corre `pnpm audit` y `pnpm why <paquete>`: dice qué es y quién lo trae.
2. Si Dependabot ya abrió el PR, revísalo y fusiónalo. Si no, sube la versión tú.
3. Si lo trae otro paquete que todavía no se corrige, fuerza la versión con `overrides` en `pnpm-workspace.yaml` y corre todas las pruebas.
4. Si no hay corrección, revisa si la app usa la parte que falla. Anota la decisión y su fecha en `DECISIONES.md`, **sin explicar cómo aprovecharla**: el repo es público.

GitHub avisa por correo solo a quien cambió por última vez el horario de esa revisión, y la apaga si el repo pasa 60 días sin movimiento. Se puede correr a mano desde la pestaña *Actions*.

### Llaves

Los pasos para cambiar cada una están en la sección 2.

| Cuándo | Cuáles |
|---|---|
| Se filtró, o hay duda | Esa, el mismo día |
| Alguien con acceso deja el proyecto | Todas las que pudo ver, el mismo día. También sus accesos a Cloudflare, Supabase, Resend y GitHub |
| Antes de lanzar | Todas las usadas en desarrollo |
| Cada 12 meses | Todas las de la tabla de la sección 2 |

`SESION_SECRETO` saca a todos de su cuenta: cámbialo de madrugada.

| Fecha | Qué se cambió | Quién |
|---|---|---|
| Pendiente | Todas, antes de lanzar | |

## 11. Publicar

```powershell
pnpm publicar staging
pnpm publicar produccion
```

**No uses `wrangler deploy` a secas.** El ambiente se elige al compilar: sin eso, se sube la configuración local con el nombre de producción.

- A producción solo se publica desde `main`, sin cambios sin guardar e igual al de GitHub.
- Se detiene si en `wrangler.jsonc` queda algo en `PENDIENTE`.
- Con `--ensayo` compila y enseña lo que subiría, sin subir nada.
- No aplica migraciones de la base: esas van antes.

Al terminar revisa solo la app publicada. También se puede revisar cuando quieras:

```powershell
pnpm comprobar:ambiente https://app.inarimex.com
```

Solo pide páginas, sin entrar ni mandar nada: el ambiente, HTTPS, encabezados de seguridad, que lo privado mande a entrar, que lo de desarrollo no exista, la llave de Turnstile, los buscadores y que la base conteste. Si algo sale **MAL**, regresa a la versión anterior (sección 5).

**No alcanza a ver:** que salgan los correos, los Cron, los videos, los pagos ni que se pueda entrar con una cuenta. Eso se prueba a mano.

**Los ajustes de Supabase** no se publican solos: el panel no toma `supabase/config.jsonc`. Para ver qué cambia, crea un [token personal](https://supabase.com/dashboard/account/tokens), ponlo en la terminal y bórralo en Supabase al terminar:

```powershell
$env:SUPABASE_ACCESS_TOKEN = Read-Host "Token"
```

```powershell
pnpm comprobar:supabase <proyecto>
```

`<proyecto>` son las 20 letras de su dirección. Solo lee: contraseñas, sesiones, segundo factor, límites, enlaces, plantillas de correo, lo que enseña la base, archivos públicos y el respaldo. Lo que salga **MAL** se corrige en el panel.

**El dominio de los correos.** Sin SPF, DKIM y DMARC, los correos se van a spam y nadie puede confirmar su cuenta:

1. En Resend, *Domains > Add Domain* con el dominio de `REMITENTE` (`server/nucleo/correo.ts`).
2. Copia en Cloudflare DNS los registros que da, tal cual. **No borres los que ya están:** el MX del dominio principal es de otro buzón.
3. Agrega `_dmarc` (TXT): `v=DMARC1; p=none; rua=mailto:<correo que reciba los reportes>`.
4. Revisa. Un cambio puede tardar unas horas en verse:

```powershell
pnpm comprobar:correo
```

Solo consulta registros públicos. Lo que salga **MAL** se corrige antes de mandar; **ojo** puede esperar. No sabe si la llave es la de nuestra cuenta: en Resend el dominio debe decir *Verified*. Después de la beta, si los reportes salen limpios, cambia `p=none` por `p=quarantine`.

## 12. Falta antes de lanzar

- [ ] Dar de alta el dominio en Resend y que `pnpm comprobar:correo` salga limpio (sección 11, D-196)
- [ ] Ensayar en staging la restauración y el regreso de versión, y medir cuánto tardan
- [ ] Correr el ensayo de carga en staging (sección 9)
- [ ] Publicar en staging con `pnpm publicar staging` y que la revisión salga limpia (sección 11)
- [ ] Comprobar en staging si regresar de versión cambia los secretos
- [ ] Vigilar `/api/salud/completa` cada 5 minutos con un servicio de fuera que avise si no contesta 200 (Luis elige cuál). Es lo único que avisa si se detienen todas las tareas, porque los correos también son una (D-174)
- [ ] **Antes de abrir la app:** usar en Cloudflare una llave de servicio nueva de Supabase (`sb_secret_…`) y prender *Authentication > Rate Limits > Enable IP address forwarding*. Sin las dos cosas, toda la app comparte 150 entradas y renovaciones de sesión cada 5 minutos (D-176)
- [ ] Decidir dónde vive la copia de los archivos y programarla una vez al día (Luis). Propuesta: un bucket privado de Cloudflare R2, sin guardar versiones viejas
- [ ] Decidir si se contrata la recuperación a un punto en el tiempo (Luis)
- [ ] Revisión legal del aviso de la sección 3 y de cuándo se manda (Luis)
- [ ] Correo de contacto (P-10)
- [ ] Que al menos dos personas puedan entrar a Cloudflare, Supabase, Resend y GitHub, con segundo factor
- [ ] Confirmar que los avisos de Dependabot estén encendidos en GitHub; solo lo ve quien administra el repo (*Settings > Advanced Security*)
- [ ] Cambiar todas las llaves usadas en desarrollo
