// Cómo se lee cada acción de la bitácora (RF-83). Si una migración anota una acción nueva, su texto
// va aquí: bitacora.test.ts lo revisa.

type Detalle = Record<string, string | number | boolean>;
type Texto = string | ((d: Detalle, objeto: string) => string);

const RESULTADO: Record<string, string> = {
  aprobada: "Aprobó los datos",
  rechazada: "Rechazó los datos",
  correccion_pedida: "Pidió corregir los datos",
};
const SEGURIDAD: Record<string, string> = {
  normal: "Reactivó",
  pausada: "Pausó",
  suspendida: "Suspendió",
  cierre_solicitado: "Pidió cerrar",
};
const DOCUMENTO: Record<string, string> = {
  frente: "Abrió el frente de la INE",
  reverso: "Abrió el reverso de la INE",
  constancia: "Abrió la constancia fiscal",
};
const POSTULACION: Record<string, string> = {
  enviada: "enviada",
  vista: "vista",
  en_revision: "en revisión",
  entrevista: "entrevista",
  contratado: "contratado",
  descartado: "descartado",
  retirada: "retirada",
};
const ROL: Record<string, string> = {
  dueno: "dueño",
  encargado: "encargado",
  reclutador: "reclutador",
};
/** Para decir qué fue aunque ya se haya borrado y no quede su nombre. */
const OBJETO: Record<string, string> = {
  organizacion: "la empresa",
  sucursal: "la sucursal",
  rfc: "un RFC",
  vacante: "la vacante",
};
const HEADHUNTING: Record<string, string> = {
  en_busqueda: "Empezó a buscar para una solicitud de headhunting",
  terna_lista: "Mandó la terna de una solicitud de headhunting",
  cerrada: "Cerró una solicitud de headhunting",
  cancelada: "Canceló una solicitud de headhunting",
};
const nombre = (lista: Record<string, string>, valor: unknown) =>
  lista[String(valor)] ?? String(valor).replaceAll("_", " ");

type Tema = "empresas" | "cuentas" | "documentos" | "postulaciones" | "entradas" | "sistema";

export const NOMBRE_TEMA: Record<Tema, string> = {
  empresas: "Empresas y vacantes",
  cuentas: "Cuentas y equipos",
  documentos: "Documentos personales",
  postulaciones: "Postulaciones",
  entradas: "Entradas al panel",
  sistema: "Configuración y tareas",
};

export const NOMBRE_QUIEN = {
  admin: "Administradores",
  empresa: "Empresas",
  candidato: "Candidatos",
  app: "La app sola",
} as const;

export const ACCIONES: Record<Tema, Record<string, Texto>> = {
  empresas: {
    "verificacion.resolver": (d, objeto) => `${nombre(RESULTADO, d.resultado)} de ${objeto}`,
    "seguridad.cambiar": (d, objeto) => `${nombre(SEGURIDAD, d.a)} ${objeto}`,
    "vacante.resolver": (d) => (d.aprobado ? "Aprobó la vacante" : "Regresó la vacante"),
    "vacante.pausar_sin_atender": "Pausó la vacante porque nadie abrió sus postulaciones",
    "cambio.resolver": (d) => (d.aprobado ? "Aprobó el cambio" : "Rechazó el cambio"),
    "reporte.crear": () => "Hizo un reporte",
    "reporte.resolver": (d) =>
      d.estado === "procede" ? "Cerró un reporte: sí pasó" : "Cerró un reporte: no procede",
    "reporte.corregir": (d) =>
      d.estado === "procede"
        ? "Cambió el resultado de un reporte a: sí pasó"
        : "Cambió el resultado de un reporte a: no procede",
    "reporte.revisar_respuesta": "Leyó lo que contestó la empresa a un reporte",
    "headhunting.poner_en_terna": "Agregó a una persona a una terna",
    "headhunting.quitar_de_terna": "Quitó a una persona de una terna",
    "headhunting.mover": (d) => nombre(HEADHUNTING, d.a),
    "sucursal.cerrar": "Cerró la sucursal",
    "empresa.solicitar_cierre": "Pidió cerrar la empresa",
    "empresa.descartar_registro": "Descartó el registro de la empresa",
    "empresa.borrar": "Borró una empresa cerrada y todos sus datos",
    "plan.prueba": (d) => `Activó la prueba gratis del plan ${nombre({}, d.plan)}`,
  },
  cuentas: {
    "cuenta.estado": (d) => (d.estado === "activo" ? "Reactivó la cuenta" : "Suspendió la cuenta"),
    "cuenta.borrar": (d) =>
      d.sin_confirmar ? "Borró una cuenta sin confirmar" : "Borró la cuenta",
    "cuenta.contrasena": "Se cambió la contraseña",
    "cuenta.datos": "Descargó sus datos",
    "cuenta.correo": "Se cambió el correo de la cuenta",
    "cuenta.sesiones_cerradas": (d) =>
      d.cuantas === 1
        ? "Cerró su cuenta en otro dispositivo"
        : `Cerró su cuenta en otros ${d.cuantas} dispositivos`,
    "cuenta.dispositivo_nuevo": "Entró desde un dispositivo nuevo",
    "cuenta.correo_no_llega": (d) =>
      d.motivo === "queja"
        ? "Marcó un correo como no deseado: ya no se le escribe"
        : "Rebotó su correo: ya no se le escribe",
    "equipo.asignar": (d) => `Cambió su lugar en el equipo: ${nombre(ROL, d.rol)}`,
    "equipo.quitar": "Quitó a alguien del equipo",
  },
  documentos: {
    "documento.abrir": (d) => nombre(DOCUMENTO, d.documento),
    "evidencia.abrir": "Abrió una foto de un reporte",
    "identificacion.borrar": "Borró la INE",
    "constancia.borrar": "Borró la constancia fiscal",
  },
  postulaciones: {
    "postulacion.cambiar_estado": (d) =>
      `Movió una postulación de ${nombre(POSTULACION, d.de)} a ${nombre(POSTULACION, d.a)}`,
  },
  entradas: {
    "segundo_factor.entrar": "Entró al panel",
    "segundo_factor.activar": "Activó su segundo factor",
    "segundo_factor.intento": "Escribió un código del segundo factor",
  },
  sistema: {
    "datos.exportar": (d) =>
      `Bajó la lista de ${d.lista}: ${Number(d.registros).toLocaleString("es-MX")} renglones`,
    "preregistros.importar": (d) =>
      `Importó pre-registros: ${Number(d.registros).toLocaleString("es-MX")} nuevos`,
    "preregistros.vaciar": (d) =>
      `Vació la lista de pre-registros: ${Number(d.registros).toLocaleString("es-MX")}`,
    "config.crear": "Agregó un ajuste",
    "config.editar": (d) =>
      d.a === undefined ? "Cambió un ajuste" : `Cambió un ajuste de ${d.de} a ${d.a}`,
    "config.borrar": "Borró un ajuste",
    "lista_69b.cargar": (d) =>
      `Actualizó la lista 69-B: ${Number(d.registros).toLocaleString("es-MX")} RFC`,
    "limpieza.archivos": (d) => `Borró archivos abandonados: ${d.borrados}`,
    "limpieza.videos": (d) => `Borró videos de postulación: ${d.borrados}`,
  },
};

const TEXTOS: Record<string, Texto> = Object.assign({}, ...Object.values(ACCIONES));

/** Una acción que todavía no tiene texto se ve con su clave: es mejor que esconderla. */
export function textoDeAccion({
  accion,
  detalle,
  recursoTipo,
}: {
  accion: string;
  detalle: Detalle;
  recursoTipo: string | null;
}): string {
  const texto = Object.hasOwn(TEXTOS, accion) ? TEXTOS[accion] : accion;
  return typeof texto === "function"
    ? texto(detalle, nombre(OBJETO, recursoTipo))
    : (texto ?? accion);
}
