# Revisión de seguridad antes de lanzar

**Qué es:** la lista que pide RNF-30, con OWASP ASVS 5.0.0, niveles 1 y 2. Cada sección dice cómo está InariMex y dónde se comprueba.
**Dueño:** Curiel (C). **Estado:** borrador del 27 de diciembre de 2026, sin firmar.

**Cómo leerla:**
- ✅ **Cumple** y hay una prueba o código que lo sostiene.
- 🔶 **En parte.** Falta algo; dice qué.
- ⬜ **Falta comprobar** en staging o producción, que todavía no existen.
- **No aplica:** la app no usa eso.

**Límites de este borrador:**
- Se revisó por sección, leyendo el código y las pruebas. No es una comprobación uno por uno de los 253 puntos ni la opinión de un auditor externo.
- Este repositorio es público. Si algo está abierto y se puede aprovechar, no se describe aquí: se lleva con Curiel.

## Repetir la prueba desde fuera

```powershell
pnpm --filter @inarimex/e2e exec playwright test plataforma/seguridad
```

Pide todas las direcciones de la app a mano, como lo haría un atacante: sin cuenta, desde otro sitio, con la cuenta de otra persona, con datos raros y con cookies copiadas o alteradas. Las direcciones salen de la app, así que una pantalla nueva queda cubierta sola.

## Lista

### V1 · Textos que alguien escribe con mala intención

| Sección | Estado | Dónde se comprueba |
|---|---|---|
| V1.1 y V1.2 Que un texto no se vuelva código | ✅ | React escapa todo y no se usa `dangerouslySetInnerHTML`. La base se consulta con el cliente de Supabase. `seguridad.spec.ts` prueba direcciones con guiones y SQL |
| V1.3 Limpieza | ✅ | No se acepta HTML. Las direcciones a las que llama el servidor son fijas |
| V1.4 y V1.5 Memoria y datos empaquetados | ✅ | TypeScript y JSON validado con Zod. Las facturas XML se guardan, no se interpretan |

### V2 · Reglas y validación

| Sección | Estado | Dónde se comprueba |
|---|---|---|
| V2.1 Reglas escritas | ✅ | `REQUERIMIENTOS.md`, sección de reglas de negocio |
| V2.2 Validar en el servidor | ✅ | Zod en `packages/esquemas` y las reglas de la base |
| V2.3 Orden y límites | ✅ | Los cambios de estado pasan por funciones de la base, en una sola operación. pgTAP 30, 41 y 54 |
| V2.4 Contra robots | ✅ | Turnstile y límite de intentos en acceso, postulación, video y páginas públicas. Además, un tope general por persona (D-170) |

### V3 · El navegador

| Sección | Estado | Dónde se comprueba |
|---|---|---|
| V3.2 Interpretar mal un archivo | ✅ | `nosniff` en toda respuesta. `seguridad.spec.ts` |
| V3.3 Cookies | ✅ | `__Host-`, `HttpOnly`, `Secure` y `SameSite=Lax`. `acceso.spec.ts` |
| V3.4 Encabezados | 🔶 | CSP con un permiso distinto en cada respuesta y nadie puede meter la app en un marco: `seguridad.spec.ts`. HSTS solo se activa fuera de local: ⬜ |
| V3.5 Peticiones desde otro sitio | ✅ | Se rechazan en todas las rutas. `seguridad.spec.ts` y `rutas-con-permiso.test.ts` |
| V3.7 Mandar a otro sitio | ✅ | Al entrar solo se regresa a pantallas de la app. `seguridad.spec.ts` |

### V4 · Servicios

| Sección | Estado | Dónde se comprueba |
|---|---|---|
| V4.1 Respuestas y encabezados | 🔶 | La dirección de internet de la persona la pone Cloudflare. ⬜ Confirmar en staging que nadie la puede cambiar |
| V4.2 Mensajes HTTP | ⬜ | Lo hace Cloudflare. Se revisa con OWASP ZAP |
| V4.3 GraphQL y V4.4 WebSocket | No aplica | Supabase trae GraphQL: apagado por migración (pgTAP 98) y lo revisa `pnpm comprobar:supabase` (D-175) |

### V5 · Archivos

| Sección | Estado | Dónde se comprueba |
|---|---|---|
| V5.1 Reglas escritas | ✅ | `ARQUITECTURA.md` 9.4 y los límites de cada bucket |
| V5.2 Lo que se sube | ✅ | Se revisan el peso y los primeros bytes, no el nombre. No se aceptan comprimidos |
| V5.3 Dónde se guarda | ✅ | Buckets privados. El nombre lo pone el servidor |
| V5.4 Lo que se baja | 🔶 | Pasa por el Worker, con permiso y tipo fijo. No hay antivirus: falta decidir si se contrata |

### V6 · Entrar

| Sección | Estado | Dónde se comprueba |
|---|---|---|
| V6.1 Reglas escritas | ✅ | `ARQUITECTURA.md` 9.1 y ADR-016 |
| V6.2 Contraseñas | 🔶 | 10 caracteres o más, sin reglas raras; cambiarla pide la actual. ⬜ Encender la revisión contra contraseñas filtradas (plan Pro, Luis) |
| V6.3 Entrar | 🔶 | Límite de intentos y el mismo mensaje exista o no el correo. El segundo factor es obligatorio solo para administradores (RNF-32); ASVS lo pide para todos |
| V6.4 Recuperar la cuenta | ✅ | Enlace por correo, de un solo uso. No se salta el segundo factor. `acceso.spec.ts` |
| V6.5 y V6.6 Códigos | ✅ | 6 números, vencen y tienen límite. pgTAP 06 y 68 |
| V6.8 Entrar con otra cuenta | No aplica | No hay "Entrar con Google" |

### V7 · Sesiones

| Sección | Estado | Dónde se comprueba |
|---|---|---|
| V7.1 y V7.3 Cuánto duran | ✅ | Máximo 30 días. La de un administrador, 12 horas, y se cierra entre 30 y 90 minutos después de la última vez que la usó (D-171). `sesion.test.ts` |
| V7.2 Cómo se guardan | ✅ | Cifradas. Alterar la cookie no abre nada: `seguridad.spec.ts` |
| V7.4 Cerrarlas | ✅ | "Salir" vale al momento, también para una cookie copiada (D-165). Suspender corta el acceso (D-092). pgTAP 42 y 94 |
| V7.5 Ver y cerrar mis dispositivos | 🔶 | `/cuenta/dispositivos`. Cerrar uno no pide la contraseña (decidido en D-124) |

### V8 · Permisos

| Sección | Estado | Dónde se comprueba |
|---|---|---|
| V8.1 Reglas escritas | ✅ | `ARQUITECTURA.md`, sección 6 |
| V8.2 y V8.3 Solo lo tuyo | ✅ | `autorizar` en cada ruta y RLS en todas las tablas. pgTAP 01 y las de cada tabla; `seguridad.spec.ts` |
| V8.4 Una empresa no ve a otra | ✅ | `seguridad.spec.ts`; pgTAP 22 y 33 |

### V9 y V11 · Tokens y cifrado

| Sección | Estado | Dónde se comprueba |
|---|---|---|
| V9 Tokens | ✅ | Los firma y revisa Supabase Auth. El navegador nunca los ve |
| V10 OAuth y OIDC | No aplica | |
| V11.1 Qué se cifra y con qué | ✅ | Tabla de abajo. Cada cuándo se cambian las llaves: `operacion.md`, sección 10 |
| V11.2 a V11.6 Algoritmos | ✅ | WebCrypto: AES-256-GCM y SHA-256. Azar con `crypto.getRandomValues`. Las contraseñas las guarda Supabase Auth |

| Qué | Con qué | Llave |
|---|---|---|
| Cookie de sesión | AES-256-GCM | `SESION_SECRETO` |
| Avisos que manda Resend | Firma HMAC-SHA256 | Secreto del Worker |
| Enlace para dejar de recibir correos | Clave al azar por persona; solo sirve para eso | No usa |
| Contraseñas | Supabase Auth | La maneja Supabase |
| Base, archivos y respaldos guardados | Cifrado de Supabase | La maneja Supabase |

### V12 y V13 · Conexión y configuración

| Sección | Estado | Dónde se comprueba |
|---|---|---|
| V12.1 y V12.2 HTTPS | ⬜ | En Cloudflare: TLS 1.2 como mínimo y siempre HTTPS. Lo revisa `pnpm comprobar:ambiente` (D-172) |
| V12.3 Entre servicios | ⬜ | Todo sale por HTTPS. Confirmar las direcciones de producción |
| V13.1 y V13.2 Con quién habla la app | ✅ | Lista en `ARQUITECTURA.md`. La llave de servicio solo en `plataforma` y `nucleo`: `pnpm capas` |
| V13.3 Secretos | 🔶 | Cifrados en Cloudflare; `pnpm secretos` revisa el historial en cada PR. ⬜ Cambiar los usados en desarrollo |
| V13.4 No enseñar de más | ✅ | Archivos internos, mapas del código y errores: `seguridad.spec.ts`. `/dev/ui` y el simulador de video se apagan en producción; al publicar lo revisa `pnpm comprobar:ambiente` (D-172) |

### V14 · Datos personales

| Sección | Estado | Dónde se comprueba |
|---|---|---|
| V14.1 Qué es sensible | 🔶 | `DATOS-PERSONALES.md`: cada dato, quién lo ve y cuándo se borra (D-166). Falta que el abogado confirme los plazos |
| V14.2 Cuidado en el servidor | ✅ | Los registros ocultan datos personales (`registro.test.ts`). La limpieza diaria borra lo vencido (pgTAP 37) |
| V14.3 En el navegador | ✅ | `no-store` en lo privado. El navegador solo recuerda el último correo con el que se entró y preferencias |

### V15 · Código y dependencias

| Sección | Estado | Dónde se comprueba |
|---|---|---|
| V15.1 Plazos para corregir | ✅ | Grave o crítica, 7 días; las demás, 30. `operacion.md`, sección 10 (D-169) |
| V15.2 Dependencias | ✅ | Versiones fijas, Dependabot cada semana y `pnpm audit` en cada PR y cada lunes |
| V15.3 Programar a la defensiva | ✅ | Cada rol recibe solo sus campos, con un esquema de salida |

### V16 · Registros y errores

| Sección | Estado | Dónde se comprueba |
|---|---|---|
| V16.1 y V16.2 Qué se registra | ✅ | Bitácora `auditoria`, `/admin/salud` y los registros de Cloudflare |
| V16.3 Eventos de seguridad | ✅ | Quedan suspensiones, documentos abiertos, dispositivos nuevos y segundo factor. Los intentos de entrar que fallan se cuentan en `/admin/salud`, y si son muchos llega un correo (D-173, pgTAP 96) |
| V16.4 Cuidar los registros | 🔶 | La bitácora no se puede cambiar (pgTAP 03). Falta una copia fuera (Sentry, Luis) |
| V16.5 Errores | ✅ | Mensajes sin detalles. `seguridad.spec.ts` y `errores.test.ts` |

V17 (WebRTC) no aplica: la entrevista usa un enlace externo y el video se sube ya grabado.

## Falta antes de firmar

Necesita staging, y las cuentas de Luis:

- [ ] Correr OWASP ZAP contra staging
- [ ] Comprobar HSTS, TLS 1.2 como mínimo y que `/dev/ui` y el simulador de video no existan en producción
- [ ] Encender en Supabase la revisión de contraseñas filtradas
- [ ] Poner en producción los ajustes de `supabase/config.jsonc` y que `pnpm comprobar:supabase` salga limpio (`operacion.md`, sección 11)
- [ ] Cambiar las llaves usadas en desarrollo (`operacion.md`, sección 12)

Necesita una decisión:

- [x] Cuánto dura la sesión de un administrador (D-171)
- [ ] Antivirus para los documentos que suben las empresas
- [x] Plazos para corregir dependencias y para cambiar llaves (D-169)
- [ ] Aceptar por escrito que el segundo factor sea solo para administradores

## Firma

Firma quien revisó, no quien escribió el código. Con algo en 🔶 o ⬜ se puede firmar solo si se anota por qué se acepta.

| Fecha | Versión | Qué se aceptó y por qué | Quién |
|---|---|---|---|
| | | | |
