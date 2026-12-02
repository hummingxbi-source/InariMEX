## Qué cambia y por qué

<!-- Una o dos frases. Liga el issue o el requerimiento (RF-xx) si aplica. -->

**Parte:** A / B / C

## Cómo probarlo

<!-- Pasos para verlo funcionando en local o en staging. Captura si es visual. -->

## Lista antes de pedir revisión

- [ ] El PR hace una sola cosa y solo toca carpetas y tablas de mi parte (o el dueño ya está de revisor)
- [ ] Las rutas nuevas llaman a `autorizar` y validan la entrada con Zod en el servidor
- [ ] No hay consultas a la base fuera de `repositorios/`
- [ ] Tabla o política nueva: RLS activado y prueba pgTAP que intenta leer datos ajenos
- [ ] Hay pruebas de lo nuevo y pasan en CI
- [ ] No hay secretos ni datos de personas reales en el código, las pruebas o las capturas
- [ ] No uso `clienteDeServicio()` (o C ya lo aprobó)
- [ ] Probado en celular (360 px) con estados de carga, vacío y error
- [ ] Documentación actualizada si cambió un contrato, un flujo o una decisión

## ¿Toca RLS, migraciones, auth, pagos, `server/nucleo` o `.github`?

- [ ] No
- [ ] Sí: necesita la aprobación de los otros dos
