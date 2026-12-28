type TextoAjuste = { etiqueta: string; ayuda: string };

/** Cómo se llama y qué hace cada ajuste (RF-55), en el orden de la pantalla. */
export const GRUPOS_DE_AJUSTES: { titulo: string; ajustes: Record<string, TextoAjuste> }[] = [
  {
    titulo: "Vacantes",
    ajustes: {
      "vacantes.salario_minimo_mensual": {
        etiqueta: "Salario mínimo al mes",
        ayuda: "En pesos. Una vacante de tiempo completo no puede ofrecer menos.",
      },
      "vacantes.minimo_para_avisar": {
        etiqueta: "Coincidencia para avisar",
        ayuda: "De 0 a 90. Desde qué porcentaje le aviso a alguien de una vacante nueva.",
      },
      "vacantes.dias_recordar_sin_atender": {
        etiqueta: "Días para recordar",
        ayuda: "Sin atender postulaciones, le recuerdo a la empresa.",
      },
      "vacantes.dias_pausar_sin_atender": {
        etiqueta: "Días para pausar",
        ayuda: "Si sigue sin atenderlas, pauso la vacante.",
      },
    },
  },
  {
    titulo: "Búsqueda de personas",
    ajustes: {
      "talento.cv_en_la_prueba": {
        etiqueta: "CV en la prueba gratis",
        ayuda: "Cuántos puede abrir una empresa en toda su prueba.",
      },
      "talento.cv_por_dia_usuario": {
        etiqueta: "CV por día",
        ayuda: "Cuántos puede abrir cada persona de una empresa.",
      },
      "invitaciones.por_dia_empresa": {
        etiqueta: "Invitaciones por día",
        ayuda: "Cuántas puede mandar una empresa.",
      },
      "invitaciones.por_semana_candidato": {
        etiqueta: "Invitaciones por semana",
        ayuda: "Cuántas puede recibir un candidato, entre todas las empresas.",
      },
    },
  },
  {
    titulo: "Planes",
    ajustes: {
      "plan.dias_de_gracia": {
        etiqueta: "Días de gracia",
        ayuda: "Lo que espero cuando un pago falla.",
      },
      "plan.gracias_por_anio": {
        etiqueta: "Veces al año con gracia",
        ayuda: "Después de esas, el plan se vence al fallar el pago.",
      },
      "plan.dias_para_contestar": {
        etiqueta: "Días para contestar",
        ayuda: "Con el plan vencido, cuánto puede seguir contestando a quienes ya se postularon.",
      },
    },
  },
  {
    titulo: "Contra el abuso",
    ajustes: {
      "reportes.por_dia": {
        etiqueta: "Reportes por día",
        ayuda: "Cuántos puede mandar cada persona.",
      },
      correo_invitaciones_por_dia: {
        etiqueta: "Correos de equipo por día",
        ayuda: "Invitaciones a su equipo que mando por correo, por empresa.",
      },
      correo_por_direccion_por_dia: {
        etiqueta: "Correos por dirección al día",
        ayuda: "Desde cuántos correos dejo de mandarle invitaciones de equipo a una dirección.",
      },
    },
  },
];

const NOMBRES: Record<string, string> = {
  ...Object.fromEntries(
    GRUPOS_DE_AJUSTES.flatMap(({ ajustes }) =>
      Object.entries(ajustes).map(([clave, { etiqueta }]) => [clave, etiqueta]),
    ),
  ),
  "coincidencia.pesos": "Pesos de coincidencia",
  "metas.candidatos": "Meta de candidatos",
  "metas.empresas_activas": "Meta de empresas activas",
};

/** El nombre de un ajuste en la bitácora. El que no tiene nombre se ve con su clave. */
export const nombreDeAjuste = (clave: string | null) =>
  clave !== null && Object.hasOwn(NOMBRES, clave) ? (NOMBRES[clave] ?? clave) : clave;
