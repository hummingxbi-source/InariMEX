---
name: InariMex
description: Plataforma de empleo con empresas verificadas en Ciudad de México y Estado de México
colors:
  navy-900: "#0f1f3d"
  navy-deep: "#152a4f"
  navy: "#1c3561"
  navy-700: "#2a4774"
  sky-600: "#44699e"
  sky-500: "#6f93c4"
  sky-300: "#a9c1e2"
  sky-200: "#cfddf0"
  sky-100: "#e6eef8"
  orange: "#f3842e"
  orange-texto: "#a95216"
  orange-100: "#fdebdb"
  paper: "#f6f1e8"
  paper-2: "#fbf8f2"
  ink-soft: "#3a4b6b"
  ink-muted: "#55627c"
  mist: "#c9d2e1"
  cumple: "#2d7756"
  cumple-fondo: "#e3f1ea"
  no-cumple: "#b3412e"
  no-cumple-fondo: "#f8e4df"
typography:
  display:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 600
    lineHeight: 1.1
  headline:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: 1.2
  title:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.45
  body:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.45
rounded:
  campo: "8px"
  tarjeta: "14px"
  full: "9999px"
components:
  button-primary:
    backgroundColor: "{colors.orange}"
    textColor: "{colors.navy-900}"
    rounded: "{rounded.campo}"
    height: "48px"
  button-contorno:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.navy}"
    rounded: "{rounded.campo}"
    height: "48px"
  input:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.navy}"
    rounded: "{rounded.campo}"
    height: "48px"
  card:
    backgroundColor: "{colors.paper-2}"
    rounded: "{rounded.tarjeta}"
  nav-lateral:
    backgroundColor: "{colors.navy-deep}"
    textColor: "{colors.sky-200}"
    width: "248px"
---

# InariMex · sistema de diseño

> Registra lo que ya existe (`packages/ui/src/estilos/tokens.css`, REQUERIMIENTOS sección 9) y las
> decisiones D-070 a D-076. La fuente de verdad de los valores es `tokens.css`; si cambian, se
> actualiza aquí.

## Overview

Producto en modo *Operar*: la persona viene a terminar algo (armar su CV, registrar su empresa,
revisar postulantes). La marca vive en los detalles: la noche con volcanes de inarimex.com en
momentos clave, la colita de la "a" en las esperas y el zorro con medida. Todo lo demás es claro,
plano y familiar.

Dos marcos en la parte de empresa:

- **Registro (`MarcoRegistro`):** modo enfoque a pantalla completa, sin menú. Computadora: noche a
  la izquierda (etapas y porqué) y la pregunta como único título a la derecha. Celular: franja con
  la etapa y la barra con colita; botón principal fijo abajo.
- **Panel (`MarcoEmpresa`):** menú lateral en `navy-deep` (≥1024 px), riel de íconos (768 a 1023
  px) y barra inferior con "Más" (celular). Encabezado de página: título a la izquierda, acción
  principal a la derecha.

## Colors

- Fondo general `paper`; tarjetas y paneles `paper-2`. Nunca blanco puro.
- Texto `navy`; apoyo `ink-soft` e `ink-muted`.
- **Naranja solo para la acción principal** (un botón por pantalla) y el elemento activo del menú
  en celular. Texto naranja normal: `orange-texto` (el naranja puro no llega a 4.5:1).
- Estados: `cumple` y `no-cumple` con sus fondos. Sectores con su color fijo (RN-13).
- Noche (`navy-900`) solo en el panel del registro, la pantalla de carga y bienvenidas.

## Typography

DM Sans 400, 500 y 600. Escala fija: 12 / 14 / 16 / 18 / 22 / 28 / 40 / 64. En el panel no se usan
40 ni 64. Cifras tabulares en contadores, RFC, celulares y tablas. Títulos con `text-balance`.

## Layout

- Formularios: una sola columna, 560 a 640 px de ancho. Etiquetas arriba del campo.
- Listas y tableros: hasta 1024 px (`max-w-5xl`), dos columnas de tarjetas en computadora.
- Jerarquía de cada pantalla: título y acción principal; lo que pide atención; el contenido; los
  datos secundarios en 14 px `ink-muted`.
- Áreas de toque de 44 px como mínimo. Respetar `safe-area-inset` arriba y abajo.

## Elevation & Depth

Plano. Sin sombras (RNF-04): la profundidad sale de bordes de 1 px `mist` y del cambio de fondo
entre `paper` y `paper-2`. La única capa sobre otra es la hoja "Más" del celular, con un velo navy.

## Shapes

Radio de 8 px en campos y botones, 14 px en tarjetas, círculos para avatares e íconos de estado.
Íconos propios de trazo 1.75 en cuadrícula de 24 (nada de librerías genéricas).

## Components

- **Botón principal:** naranja, texto navy, 48 px de alto, se hunde un poco al presionarlo.
- **Campo:** etiqueta arriba, ayuda abajo, error al salir del campo que se quita al corregir, el
  campo vibra una vez (nada con "reducir movimiento").
- **Subir documento:** sube al elegir, con avance real; la constancia en PDF llena sola RFC, razón
  social y código postal (D-075).
- **Mapa del domicilio:** pin fijo al centro que se levanta al mover el mapa; mosaicos por el
  Worker; si no carga, el formulario sigue (D-074).
- **Para empezar a contratar:** lista de pasos con barra que termina en la colita; el siguiente
  paso es el botón principal.
- **Zorro (`NotaZorro`):** carita chica con una frase en primera persona.

## Do's and Don'ts

**Sí:** una pregunta clara por pantalla del registro; decir por qué se pide cada dato; "Guardar y
salir" siempre; mostrar lo hecho palomeado; un solo naranja por pantalla; anchos por clase CSS (la
CSP no deja `style` en línea).

**No:** gradientes duros, sombras, tres tarjetas iguales en fila, emojis, vidrio, guiones largos en
textos, Inter, Geist o Space Grotesk, franjas de color a la izquierda, testimonios falsos, bento
grids, viñetas con palomita, orbes, neón, morado con negro (RNF-04). Tampoco etiquetas pequeñas
encima de los títulos, ni destinos del menú que todavía no existen.
