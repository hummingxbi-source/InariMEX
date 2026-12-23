# Product

<!-- impeccable:product-schema 1 -->

> Escrito el 20 de diciembre de 2026 a partir de `docs/REQUERIMIENTOS.md`, `docs/DECISIONES.md`,
> `docs/IDENTIDAD.md` y los documentos de la Parte B. Lo marcado **(por confirmar)** no está decidido.
> Si algo aquí contradice esos documentos, mandan ellos: actualiza este archivo.

## Platform

web

PWA instalable (app.inarimex.com). No hay app nativa. Celular primero para el candidato; la parte
de empresa se diseña para escritorio de 1440 px y funciona completa en celular (RNF-02).

## Users

- **Candidatos (InariTalents):** personas mayores de 18 años que buscan empleo en Ciudad de México
  y Estado de México, sobre todo desde el celular, muchas con poca experiencia usando apps de
  trabajo. Arman su CV, buscan vacantes cerca y se postulan.
- **Empresas:** dueños de un local (fondas, consultorios, escuelas chicas) y áreas de Recursos
  Humanos de cadenas con varias sucursales (hospitales, restaurantes, colegios). Roles: dueño de la
  cuenta, encargado de sucursal y reclutador. Entran desde la computadora de la oficina y desde el
  celular entre pendientes.
- **Administradores:** Luis (InariMex), que verifica empresas, resuelve reportes y atiende
  headhunting; HummingX como soporte.

## Product Purpose

Conectar a personas con empleos cercanos en tres sectores al lanzar (Salud, restaurantes y
escuelas), con empresas verificadas. Éxito: que una empresa nueva pase de registrarse a recibir
postulantes sin ayuda, y que un candidato se postule con su CV completo en pocos minutos.

## Positioning

- Toda empresa se verifica antes de publicar (RFC, constancia, domicilio real, INE si el correo es
  personal) y se vigila después con reportes: protege a los candidatos de vacantes falsas.
- Organizaciones con sucursales: cada vacante sale de una sucursal con domicilio, así que la
  distancia al candidato es real.
- Sin campos discriminatorios (edad, sexo, apariencia), sin foto en las tarjetas de candidatos y
  sueldos visibles desde el mínimo legal.

## Operating Context

- Lanzamiento: 11 de febrero de 2027, solo Ciudad de México y Estado de México.
- Avisos por correo (no WhatsApp).
- La empresa ve el celular del candidato solo cuando hay entrevista confirmada; no descarga CV.
- Planes y precios para empresas los define Luis **(por confirmar)**.

## Capabilities and Constraints

- Stack: React Router 7 en Cloudflare Workers, Supabase (Postgres con RLS). El navegador solo habla
  con el Worker (ADR-003). CSP estricta: sin estilos ni scripts en línea.
- Partes: A Candidato (Emmanuel), B Empresa (Juan Pablo), C Plataforma y seguridad (Curiel).
- Terminología: "sucursal" (no "local"), "organización" solo por dentro, "vacante", "postulante",
  "dueño de la cuenta", "encargado", "reclutador".

## Brand Commitments

- Identidad de inarimex.com: noche navy con volcanes, paleta navy, naranja y cielo, fondo papel
  (nunca blanco puro), DM Sans. Ver `DESIGN.md` y `docs/IDENTIDAD.md`.
- El zorro habla en primera persona, con medida: en empresas aparece menos y más serio (solo
  primer ingreso, pantallas vacías y confirmaciones). Nunca en tablas, formularios largos ni errores.
- La colita de la "a" marca las esperas y el avance.
- Vocabulario: "Cada talento tiene su lugar", "InariTalents", "Coincide contigo", "Te avisamos".
- Español de México, trato de "tú", sin tecnicismos. Un solo botón principal por pantalla.

## Evidence on Hand

- Logo, zorro y paisaje de la landing en `public/paisaje` y `packages/ui`.
- Prospectos de pantallas en `docs/pantallas/` (d1 a d5, m1, m2).
- No hay testimonios, clientes ni cifras reales: no se inventan.

## Product Principles

1. Guiar sin parecer trámite de gobierno: preguntas cortas, el porqué de cada dato y salir y
   seguir después sin perder nada.
2. Confianza primero: verificar y proteger a ambos lados, sin castigar a inocentes.
3. Cada pantalla dice dónde estás y qué sigue (RNF-01).
4. Lo que no existe todavía no se muestra: nada de botones que llevan a "próximamente".

## Accessibility & Inclusion

WCAG 2.2 AA: contraste 4.5:1, áreas de toque de 44 px, teclado completo, lector de pantalla y
"reducir movimiento" respetado (RNF-06, RNF-07).
