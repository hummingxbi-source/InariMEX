# Parte B (Empresa): lo que cambió y lo que necesito de A y de C

**De:** Juan Pablo (B) · **Para:** Emmanuel (A) y Curiel (C) · **Fecha:** 17 de diciembre de 2026
**Rama:** `b/empresa`

Este documento se puede pasar tal cual a su Claude. Resume lo que decidí en la Parte B el 16 y 17 de diciembre, qué toca de sus partes y qué necesito que revisen o construyan. El detalle completo está en `docs/`:

| Documento | Qué tiene |
|---|---|
| `EMPRESA-CIERRE.md` | **Empezar aquí.** Decisiones finales, estados de la empresa, pagos y fraude, listas, avisos nuevos y la lista única para Luis |
| `SEGURIDAD-EMPRESAS.md` | Verificación, entrevistas seguras, reportes, encuesta y preguntas de descarte |
| `EMPRESA-REGISTRO.md` | Caminos de registro, roles, plan compartido |
| `EMPRESA-SUCURSALES-Y-TALENTO.md` | Organizaciones y sucursales, sueldo mínimo, distancia, recorrido de talento, foto |
| `VACANTES-POR-SECTOR.md` | Campos distintos para Salud, Restaurantes y Escuelas |

**Importante:** nada de esto está aprobado todavía por Luis. Lo ve el 11 de enero, que es la última junta antes del lanzamiento. Se construye así y se ajusta si pide un cambio. Los números (precios, límites, topes, plazos) van **configurables**, nunca fijos en el código.

---

## 1. Resumen en diez puntos

1. **Empresas verificadas.** RFC obligatorio, y nadie publica hasta que Luis aprueba a la empresa. Ya no se revisa "la primera vacante".
2. **Organizaciones y sucursales.** "Hospital Jardín" es la organización; "Neza" y "Metepec" son sucursales. Toda vacante sale de una sucursal. Toda empresa tiene al menos una, aunque no lo sepa.
3. **Tres roles en la empresa:** dueño de la cuenta, encargado de sucursal y reclutador (opcional). **Una sucursal no ve a los postulantes de otra.**
4. **El contacto del candidato (celular y correo) se muestra hasta que el candidato confirma una entrevista.** Antes era desde la postulación.
5. **El video se abre hasta que la empresa pasa a la persona a "En revisión".**
6. **Los mensajes dentro de la app pasan a obligatorios** para el lanzamiento.
7. **Reportes que pausan:** peligro pausa la sucursal, engaño pausa la vacante. Luis decide cada uno.
8. **Encuesta después de la entrevista** desde febrero. Solo contesta el candidato; la empresa no califica a nadie.
9. **Campos por sector** en vacantes y en el CV: propinas, guardias, pago por hora clase.
10. **La empresa no descarga CV,** y el dueño ve quién abrió cuál.

---

## 2. Para Curiel (C)

### 2.1 Lo más urgente: el modelo de datos

Hoy existen `empresas`, `empresa_miembros` y `vacantes` con una cuenta por empresa (D-017, PR #26). Lo nuevo necesita:

```
organizaciones        (id, nombre, logo_path, descripcion, sector_principal, estado_verificacion,
                       estado_seguridad, creado)
organizacion_rfc      (organizacion_id, rfc UNIQUE, razon_social, cp_fiscal, tipo_persona,
                       constancia_path, verificado_en)          -- privada: dueño y admin
sucursales            (id, organizacion_id, nombre_corto, nombre_propio NULL, domicilio,
                       ubicacion geography, cp, rfc_id, estado_seguridad, estado)
miembros              (organizacion_id, perfil_id UNIQUE, rol: dueño|encargado|reclutador)
miembro_sucursales    (perfil_id, sucursal_id)                  -- en cuáles actúa
invitaciones_equipo   (organizacion_id, sucursal_id, correo, rol, vence_en, estado)
solicitudes_acceso    (organizacion_id, perfil_id, estado, creado)
verificaciones        (organizacion_id, tipo, resultado, revisor_id, nota, creado)   -- sin imágenes de INE
vacantes              + sucursal_id NOT NULL, jornada, horas_semana, campos_sector jsonb
vistas_perfil         + usuario_id, sucursal_id
```

Es una propuesta de B. Las tablas son mías, pero tocan cosas tuyas:

- **`privado.mi_empresa()` y las políticas de RLS.** Un encargado o reclutador solo debe leer vacantes, postulaciones, entrevistas, notas y mensajes de **sus** sucursales. El dueño lee todas. Propongo `privado.mis_sucursales()`.
- **`postulaciones.empresa_id`** (tuya, #32): necesita llegar a la sucursal, directo o por la vacante.
- **`puede_ver_perfil`** (sección 2.2).
- **Logos** (`logos-empresas`, D-033): pasan a ser de la organización.

Como nada está en producción, es más barato cambiarlo ahora que migrarlo después. **Necesito tu visto bueno al esquema antes de empezar.** Yo escribo la migración de mis tablas y sus pruebas pgTAP; tú revisas las funciones de `privado`.

### 2.2 Permisos que cambian

| Dato | Antes | Ahora |
|---|---|---|
| Correo y celular del candidato | Si se postuló o aceptó invitación | Solo con una **entrevista confirmada por el candidato** en esa organización |
| Video de postulación | Desde la postulación | Desde que la postulación está en `en_revision` |
| CV de un postulante | Toda la empresa | Solo la sucursal de esa vacante y el dueño |
| Todo lo anterior, con la sucursal u organización **pausada por reporte de peligro** | — | Nada, hasta que Luis reactive |
| Descarga del CV por la empresa | No definido | No existe |

Actualizar la matriz 6.1 de ARQUITECTURA y las pruebas que intentan romper cada renglón.

### 2.3 Estados de la empresa

Tres semáforos independientes; manda el más restrictivo. Tablas completas en `EMPRESA-CIERRE.md`, sección 3.

- **Verificación:** sin datos, en revisión, corrección pedida, rechazada, verificada.
- **Plan:** sin plan, prueba, activo, pago pendiente (5 días de gracia), vencido, en disputa.
- **Seguridad:** normal, vacante pausada, sucursal pausada, organización pausada, suspendida, cierre solicitado.

Dos reglas que tocan pagos: **no se cobra antes de verificar**, y durante la gracia **no se abren CV nuevos**.

### 2.4 Pasarela (se cierra el 18 de diciembre)

Lo de organizaciones necesita cuatro cosas: cobro proporcional al cambiar de plan, sucursales extra como cantidad, saldo a favor y transferencia SPEI conciliada sola. Stripe las documenta. **¿Openpay las tiene?** Si no, pesa para el ADR-006.

Reglas contra fraude en `EMPRESA-CIERRE.md`, sección 5.2. Las que son tuyas:

- Una disputa del banco pasa la cuenta a "en disputa" y arma la evidencia sola.
- El plan se activa solo con la confirmación de la pasarela, nunca a mano.
- Conciliación diaria entre la pasarela y la base, con alerta.
- Reembolsos, cupones y planes regalados: motivo obligatorio, bitácora y aviso a Luis.
- Solo se factura a un RFC verificado de la organización.
- 3D Secure en el primer cobro, si la pasarela lo ofrece.

RF-53 pasa de 3 a 5 días de gracia (D-056), con máximo 2 gracias al año.

### 2.5 Panel de administrador

| Pantalla | Qué hace |
|---|---|
| Cola de verificación | Lista de revisión de `EMPRESA-CIERRE.md` 2.1, con lo que la app ya comprobó. Botones: aprobar, pedir corrección, pedir INE, anotar llamada, rechazar |
| Cola de reportes | Por gravedad, con lo que dijo el candidato, la respuesta de la empresa y su historial |
| Facturas | La solicitud llega sola al pagar. Luis sube PDF y XML |
| Disputas y pagos rechazados | — |
| Cruce mensual con la lista 69-B del SAT | Tarea programada; solo muestra coincidencias |
| Listas editables | Motivos de reporte, palabras del filtro, motivos de descarte, señales de riesgo, topes |

La INE y la constancia de personas físicas **se borran al terminar la revisión**. Se guarda solo el resultado.

### 2.6 Otros

- **Coincidencia (RF-34):** el sueldo se compara contra **el mínimo del rango** de la vacante, y el turno cambia con los catálogos por sector (D-052).
- **Distancia (RF-108):** del punto exacto de la sucursal al código postal del candidato. Falta proveedor del mapa y la licencia del catálogo de códigos postales.
- **Avisos NT-32 a NT-46** (`EMPRESA-CIERRE.md`, sección 7) y las tareas programadas: vacante sin atender a los 7 y 14 días, días de gracia, vencimiento de invitaciones.
- **Topes:** invitaciones al día por empresa y por candidato, y CV abiertos al día por usuario.
- **Señales de riesgo:** la lista no va en el repositorio. Vive en `config` y se carga aparte. Se la paso por fuera.

### 2.7 Página pública de vacante (RF-23) — es tuya, Curiel

Al armar la Fase 2 (vacantes) me topé con esto: `anon` no lee nada de `vacantes` y la base ya dice que **la página pública la arma el Worker** con la **llave de servicio** (como `plataforma/repositorios/vista-previa.ts`). Eso vive en tu parte (C), así que no la construí para no meterme en `plataforma` ni en la CSP. Lo que necesito de ti para RF-23:

- Una ruta pública `/empleos/:slug` (sin sesión) que lea con la llave de servicio **solo** vacantes `publicada` con `vence_en > now()`, por su `slug` (la base ya lo genera al publicar).
- Datos estructurados `JobPosting` (`<script type="application/ld+json">`) para que salga en buscadores; necesito que la **CSP** deje pasar ese bloque.
- El botón "Postularme" manda a registro/entrar y regresa a la vacante.

**Ya te dejé lista la forma de los datos:** `VacanteParaCandidato` (en `server/dominios/empresa/servicios/publicadas.ts`) ahora trae `jornada`, `horasSemana` y `camposSector`, además de lo de antes. Puedes reusar `aVacanteParaCandidato` o pedirme una lectura por `slug` en mi dominio.

### 2.8 Pregunta para los dos: ¿quién hace los mensajes?

> **Resuelto el 19 de diciembre (D-064):** la tabla y su RLS las hace B en la Fase 3.

RF-44 era opcional y la tabla `mensajes` no está asignada a nadie. Ahora es obligatoria, porque sin celular a la vista es la única forma de hablar antes de la entrevista. **Propongo:** C hace la tabla, RLS y el aviso por correo; A y B hacen cada quien su pantalla con un componente compartido en `packages/ui`. Si prefieren otra división, díganlo en DECISIONES.

Reglas: un hilo por postulación; si un mensaje trae teléfono, correo, enlace o "WhatsApp" antes de una entrevista confirmada, la app avisa y no bloquea; el candidato puede reportar el mensaje.

---

### 2.9 Fase 4 (24 dic, en `b/fase-4-reportes`) — qué revisar y qué falta de tu lado

Ya construí la Fase 4 de B. Tres cosas tocan tu terreno y necesito que las revises o las completes:

| # | Qué | Detalle |
|---|---|---|
| 1 | **Revisar la migración que toca `reportes`** | `20261224160000_respuesta_de_empresa_a_reporte.sql` crea `reporte_respuestas` (nueva, de B) y las funciones `reportes_de_mi_empresa` y `responder_reporte`, que **leen tu tabla `reportes`**. La empresa solo ve el motivo y el nivel de reportes que **procedieron**, nunca quién reportó ni el relato. En tu panel, la cola de reportes (2.5) debe leer también `reporte_respuestas` para ver la respuesta de la empresa |
| 2 | **Revisar el bucket `facturas`** | `20261224150000_factura_lado_empresa.sql` crea el bucket privado `facturas` y sus políticas de Storage (el dueño lee lo de su organización; el administrador sube). Es RLS de `storage.objects`, así que lo revisamos los dos. La solicitud sigue creándose al pagar (tú) con el `uso_cfdi` que la empresa ya eligió en `organizacion_rfc` |
| 3 | **Avisar a quien tiene entrevista cuando algo se pausa** | Falta (D-096, y A#14): cuando tu flujo de pausa (`pausar_empresas`/`resolver_reporte`) oculta una sucursal o vacante, hay que encolar el aviso de "no acudas" a quien tenía entrevista agendada. El contenido lo doy yo; el disparador va en tu flujo de pausa. Hoy la empresa ya ve el motivo y responde en `/empresa/seguridad`, pero el candidato aún no recibe ese aviso |

Opcional, para después del lanzamiento: adjuntar un **archivo** de evidencia a la respuesta de la empresa (hoy es solo texto); necesitaría un bucket y sus políticas.

## 3. Para Emmanuel (A)

| # | Qué | Detalle |
|---|---|---|
| 1 | **"Confirmo" libera el contacto** | Al confirmar una entrevista, la empresa ve celular y correo. Avisarlo claro junto al botón: "Al confirmar, la empresa podrá ver tu celular y tu correo" |
| 2 | **Código postal y colonia** en el paso 1 del CV | Para la distancia real (RF-108). No se pide calle ni número. La empresa ve "a unos 8 km", nunca la colonia |
| 3 | **Campos por sector en el CV** | Salud: turnos con guardias, área, cédula declarada. Restaurantes: turnos de apertura, cierre y partido, área. Escuelas: nivel, materias y horas libres. Detalle en `VACANTES-POR-SECTOR.md` |
| 4 | **Foto del CV** | Propongo quitarla de toda la app e iniciales en su lugar (RF-109). Tú ya construiste subirla, recortarla y los 3 diseños. **Falta tu opinión y la de Luis; no la quites todavía** |
| 5 | **Preguntas de descarte** | Al candidato no se le dice que no cumplió y el dato no se manda a su navegador |
| 6 | **Vacante: lo que ve el candidato** | Domicilio exacto de la sucursal, "Hospital Jardín Neza", "antes de impuestos" junto al sueldo, "$12,000 al mes + propinas", aviso de honorarios ("Sin prestaciones de ley. Tú emites recibo") y "Empresa verificada" |
| 7 | **Entrevista segura (RF-99)** | Empresa, domicilio, hora y quién lo recibe; "Compartir con alguien de confianza"; recordatorio de que nadie cobra por una entrevista; acceso a "Reportar" y a la Línea contra la Trata 800 5533 000 |
| 8 | **Reportar** | Motivos cerrados por nivel en `EMPRESA-CIERRE.md` 6.1. "No me contrataron" y "No me contestaron" no son motivos |
| 9 | **Encuesta** | Seis preguntas un día después de la entrevista y una más a los 15 días. `SEGURIDAD-EMPRESAS.md`, sección 5 |
| 10 | **Invitaciones** | "Postularme", "No me interesa" (la empresa no ve el motivo) o vence a los 14 días. Aceptar no comparte el contacto |
| 11 | **Privacidad del candidato** | "Ocultar mi perfil a estas empresas" (al elegir una organización se oculta de todas sus sucursales); "2 empresas vieron tu CV esta semana", sin decir cuáles; preguntar "¿Sigues buscando?" tras 60 días sin actividad |
| 12 | **Postularse a otra sede** | Aviso antes de enviar: "Esta vacante es de Hospital Jardín. Quien administra la cuenta general puede ver tu postulación" |
| 13 | **Perfil de la empresa** | Yo entrego los datos (nombre, logo, descripción, sucursales, vacantes abiertas, frases de respuesta y de encuesta). La pantalla del lado del candidato es tuya. La **frase de respuesta** ("responde a la mayoría") ya la calcula B (Fase 4): hay función `tasa_de_respuesta` por organización; cuando quieras mostrársela al candidato, te dejo una versión que reciba el id de la organización |
| 14 | **Pausa por reporte** | El candidato ve "No disponible por ahora". Quien tenía entrevista recibe aviso de no acudir |
| 15 | **Varias entrevistas** por postulación | "Mis postulaciones" debe mostrarlas todas |

**Nuevo (23 dic, Fase 2):** ya publiqué los campos por sector de la vacante (`campos_sector`) y la jornada; `VacanteParaCandidato` ahora trae `jornada`, `horasSemana` y `camposSector` por si los quieres mostrar. Para que la **coincidencia** compare bien, el CV necesita los mismos campos (tema 3 de arriba). Un pendiente que dejé sin construir: el **pago por hora clase** de escuelas (pago por hora + horas, con el aproximado al mes). Lo dejé así porque toca cómo el profesor lo captura en su CV; cuando lo veamos, lo cierro contigo. Por ahora, en escuelas el sueldo va como rango mensual.

Cambia también RF-01: una cuenta por correo, pero el celular se puede repetir (familias que comparten teléfono).

**Pregunta de Luis que te toca:** si a quien fue contratado se le da gratis el PDF de su CV. La empresa lo va a pedir para su expediente y no puede descargarlo.

---

## 4. Lo que necesito que me contesten

1. **Curiel:** ¿apruebas el esquema de 2.1 o propones otro? ¿Openpay cumple 2.4?
2. **Los dos:** ¿quién hace los mensajes (2.7)?
3. **Emmanuel:** ¿quitamos la foto? ¿Te parece el aviso junto a "Confirmo"?
4. **Los dos:** el trámite de la STPS por el headhunting. ¿Le preguntamos a Luis el 11 de enero? (`SEGURIDAD-EMPRESAS.md`, sección 7)
5. **Los dos:** la factura automática quedó fuera del alcance. En el lanzamiento, Luis la sube a mano al panel. Si la pide automática, ¿la cobramos aparte?

Contesten en `DECISIONES.md`, sección 4, para que quede escrito.

---

## 5. Orden que propongo

1. Curiel revisa el esquema (2.1). Sin eso no arranco.
2. Yo: migración de mis tablas, registro y verificación, sucursales y roles.
3. En paralelo, Curiel: permisos (2.2), pasarela (2.4) y cola de verificación (2.5).
4. Para el 11 de enero, lo que ya pedía ARQUITECTURA: bandeja con video y descarte, agendar, base de talentos con límites, plan y pago en modo prueba, headhunting.
5. Lo que puede esperar a marzo si no alcanza: unir sedes que se registraron por separado, repartir el plan entre sucursales, cambio de sede, abono proporcional y plan a la medida.
