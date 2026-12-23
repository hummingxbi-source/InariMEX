# Skills de diseño de InariMex

Copiadas del repo de la landing (Landing-InariMex) el 20 de diciembre de 2026 (D-077). Claude Code
las encuentra solo en esta carpeta. **Mandan nuestros documentos**: si una skill dice algo distinto
a `docs/REQUERIMIENTOS.md` (sección 9 y RNF-04), `docs/IDENTIDAD.md`, `apps/web/DESIGN.md` o
`docs/DECISIONES.md`, se sigue lo nuestro.

| Skill | Para qué la usamos | Cuidado |
|---|---|---|
| `impeccable` | Revisar, pulir o rediseñar pantallas (`critique`, `audit`, `polish`, `layout`, `onboard`, `clarify`, `adapt`). Lee `apps/web/PRODUCT.md` y `apps/web/DESIGN.md`. Al terminar, correr su detector: `.claude/skills/impeccable/scripts/impeccable detect --json <archivos>` desde `apps/web` | La app es modo *Operar*: claridad y patrones conocidos antes que expresión. Su gancho automático (`impeccable hooks on`) no está activado: cada quien decide si lo prende en su computadora |
| `emil-design-eng` | Detalles de interacción: botones que responden al presionar, curvas, duraciones, cuándo **no** animar | Lo que se usa muchas veces al día (menú, pestañas) va sin animación |
| `animate`, `review-animations`, `animation-performance` | Animaciones con propósito (colita, zorro, confirmaciones) y revisar que no tiren cuadros | Todo se apaga con "reducir movimiento" (RNF-07) |
| `modern-web-guidance` | Diálogos, popover, formularios, accesibilidad, rendimiento: cómo se hace hoy en HTML y CSS | Nuestra CSP no deja estilos ni scripts en línea |

No se copió `design-taste-frontend`: es para landings y sitios de empresa (modo *Persuadir*). Su
lista de cosas a evitar ya está en RNF-04.
