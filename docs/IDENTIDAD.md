# Identidad del zorro en toda la app

> **Propuesta de Emmanuel (8 dic 2026).** Queremos que InariMex tenga una identidad visual propia y que el zorro esté en toda la app, no solo en la bienvenida. Este documento junta la idea y lo que ya se hizo en la Parte A. También trae sugerencias para cada parte.
>
> **Curiel y Juan Pablo:** lean su sección y opinen en `DECISIONES.md` (D-014): si les late, qué cambiarían y qué agregarían. No es obligatorio aplicar todo: es la idea que queremos que se sienta igual en las tres partes.

Complementa `REQUERIMIENTOS.md` sección 9 (paleta, tipografía y reglas del zorro), que sigue mandando.

---

## 1. Las piezas

| Pieza | Qué es | Dónde está |
|---|---|---|
| **El zorro** | El guía. Te habla en primera persona. | `apps/web/app/features/recorrido/Zorro.tsx` (`Zorro`, `ZorroDice`) |
| **La "a" con colita** | El logo: la "a" naranja con la punta de la colita blanca y contorno azul marino. | Ícono de la app (#18), `Esperas.tsx` (`ColitaA`) |
| **La colita** | El símbolo de **"algo está pasando"**: cargas y avance. | `Esperas.tsx` (`PuntaColita`, `EsperaColita`, `EsperaZorro`) |

Colores: solo la paleta de la marca (D-013). Nada de verde, rojo ni naranja pálido en mensajes.

## 2. Las tres reglas

1. **El zorro habla en primera persona, a ti.** Lo hace en confirmaciones, pantallas vacías y esperas. Ejemplos:
   - "¡Listo! Ya agregué tu curso. ¿Tienes otro?", no "Agregamos tu curso".
   - "Muy pronto te mostraré aquí las vacantes. Te aviso por correo."
2. **La colita es el símbolo de "algo está pasando".** Va en las cargas, en la barra de avance (que termina en la punta blanca) y en el ícono de la app.
3. **Con medida.** El zorro no va en formularios largos, tablas ni errores graves (REQUERIMIENTOS 9.4). Ahí habla la app, clara y directa, para no cansar ni sonar a juego.

## 3. Las esperas (de corta a larga)

| Cuánto tarda | Qué se ve | Componente |
|---|---|---|
| Al abrir la app | La animación de inarimex.com: la "a" aparece, se recorre y sale "Cada talento tiene su lugar" | `PantallaDeCarga` (D-012) |
| Enseguida | Barrita naranja arriba | `EsperaNavegacion` |
| Más de 1.2 s | La "a" se dibuja y luego su colita blanca | `EsperaColita` |
| Más de 3.5 s | El zorro te habla ("Ahorita te lo preparo…") y mueve la colita | `EsperaZorro` |

`EsperaNavegacion` ya decide sola cuál mostrar. Basta con ponerla en el marco de la pantalla.

## 4. Ya está en la Parte A (candidato)

- Carrusel de bienvenida con el zorro (D-010).
- Pantalla de carga al abrir la app (D-012).
- Esperas en tres niveles y barra de avance del CV con la punta de la colita.
- Confirmaciones en voz del zorro ("¡Listo! Ya agregué…").
- Guía para instalar en iPhone y el ícono con la colita blanca (D-011).

## 5. Sugerencias para Juan Pablo (B · Empresa)

Las empresas esperan algo **más formal**, así que el zorro aparece menos y más serio. Que se note la marca sin que parezca juego.
- **Esperas:** las mismas (`EsperaNavegacion`), sobre todo en búsquedas y reportes que tardan.
- **El zorro, solo en momentos clave:**
  - pantalla vacía ("Aún no publicas vacantes");
  - confirmación de vacante publicada;
  - primer ingreso de la empresa.

  Mejor solo su carita o la "a", en un tamaño chico.
- **Tono:** sigue siendo "tú" (AGENTS.md), pero más sobrio. Por ejemplo, "Tu vacante ya está publicada", sin "¡Listo!".
- **Tablas y listas de candidatos:** sin zorro, nada más la paleta.
- **Video o presentación para empresas:** que cierre con la "a" dibujándose y la colita, o con el zorro diciendo "Cada talento tiene su lugar".

## 6. Sugerencias para Curiel (C · Plataforma)

- **Bienvenida (`/`), registro y entrar:** que la pantalla de carga salga ahí también. Para eso hay que mover `PantallaDeCarga` a `root.tsx`.
- **"Revisa tu correo" después del registro:** el zorro con un sobre ("Te mandé un correo para confirmar tu cuenta").
- **Página no encontrada (404):** el zorro buscando ("No encontré esta página"). Un error grave (500) va sin zorro y con texto directo.
- **Aviso de sin conexión:** la colita o el zorro chiquito ("Sin internet. Guardo lo que escribas"). Además, que no tape el botón principal (pendiente en `DECISIONES.md`).
- **Correos del outbox:** firma con la "a" con colita y, si cabe, una línea en voz del zorro.
- **`Boton` en estado "cargando" (`packages/ui`):** que use una `ColitaA` chiquita en lugar de un círculo genérico.
- **Mover a `packages/ui`:** `Zorro` y `Esperas` (hoy están en la Parte A), para que B y C los usen sin copiar.
