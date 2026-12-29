// RF-94 · Preguntas frecuentes. Solo lo que la app ya hace: si cambia una regla, cambia su respuesta.
// Sin precios ni facturas (P-08, P-13) ni correo de contacto (P-10) hasta que existan.

export type Pregunta = { id: string; pregunta: string; respuesta: string };

export const PARA_CANDIDATOS: Pregunta[] = [
  {
    id: "cuesta",
    pregunta: "¿Me cuesta algo buscar trabajo aquí?",
    respuesta:
      "No. Armar tu CV, postularte y recibir avisos es gratis. Si una empresa te pide dinero para contratarte, no pagues y repórtala desde la vacante.",
  },
  {
    id: "ver-sin-cuenta",
    pregunta: "¿Puedo ver vacantes sin crear cuenta?",
    respuesta:
      "Sí. En Empleos ves el puesto, la empresa, el municipio y el sueldo. Para postularte sí necesitas tu cuenta.",
  },
  {
    id: "requisitos",
    pregunta: "¿Qué necesito para registrarme?",
    respuesta: "Tener 18 años cumplidos, un correo y un celular.",
  },
  {
    id: "sectores",
    pregunta: "¿De qué trabajos hay vacantes?",
    respuesta:
      "De salud, restaurantes y escuelas, en la Ciudad de México y el Estado de México. Son los sectores con los que empezamos.",
  },
  {
    id: "quien-ve-mis-datos",
    pregunta: "¿Quién puede ver mi celular y mi correo?",
    respuesta:
      'Solo la empresa con la que confirmas una entrevista. Antes de eso, ninguna: ni a la que te postulas ni las que te encuentran y te invitan. Si no quieres que te encuentren, quita la opción "Que las empresas me encuentren" en el último paso de tu CV.',
  },
  {
    id: "retirar",
    pregunta: "¿Y si me arrepiento de postularme?",
    respuesta:
      'Abre tu postulación y toca "Retirar mi postulación". Si cambias de opinión, puedes volver a postularte a los 2 días.',
  },
  {
    id: "empresas-reales",
    pregunta: "¿Cómo sé que la empresa es real?",
    respuesta:
      'Reviso los datos fiscales y el domicilio de cada empresa antes de que pueda publicar. Si algo no te cuadra, toca "Reportar vacante" y una persona del equipo lo revisa.',
  },
  {
    id: "borrar-cuenta",
    pregunta: "¿Puedo borrar mi cuenta?",
    respuesta:
      "Sí, cuando quieras, en Mi cuenta. Se borran tu CV, tu foto y tus postulaciones, y no se pueden recuperar. Antes puedes descargar tus datos.",
  },
];

export const PARA_EMPRESAS: Pregunta[] = [
  {
    id: "publicar",
    pregunta: "¿Qué necesito para publicar una vacante?",
    respuesta:
      "Crear tu cuenta y verificar tu empresa con tu RFC, tu constancia de situación fiscal y el domicilio. La reviso en hasta 1 día hábil. Mientras, puedes dejar lista tu vacante.",
  },
  {
    id: "prueba",
    pregunta: "¿Puedo probar antes de contratar un plan?",
    respuesta: "Sí. Tienes 14 días gratis, sin tarjeta. Empiezan cuando tú los activas.",
  },
  {
    id: "ine",
    pregunta: "¿Por qué me piden mi INE?",
    respuesta:
      "Solo la pido si te registraste con un correo personal, para confirmar que trabajas en la empresa. La borro al terminar la revisión.",
  },
  {
    id: "vigencia",
    pregunta: "¿Cuánto tiempo está publicada mi vacante?",
    respuesta:
      "30 días. Te aviso antes de que venza y la puedes renovar por otros 30. También puedes pausarla o cerrarla cuando quieras.",
  },
  {
    id: "equipo",
    pregunta: "¿Puede entrar más gente de mi empresa?",
    respuesta:
      "Sí. Invítala por correo desde Equipo y elige qué sucursales ve. Cada quien entra con su propia cuenta.",
  },
  {
    id: "contactar",
    pregunta: "¿Cuándo veo los datos de contacto de una persona?",
    respuesta:
      "Cuando se postula a tu vacante, también si llegó por una invitación tuya. En la búsqueda de talento ves su experiencia, pero no su celular ni su correo.",
  },
];
