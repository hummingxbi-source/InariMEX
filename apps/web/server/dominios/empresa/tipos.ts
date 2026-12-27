import type {
  CamposSector,
  Contrato,
  EstadoVacante,
  EstadoVerificacion,
  Grado,
  Jornada,
  Prestacion,
  RolEquipo,
  Sector,
  Turno,
} from "@inarimex/esquemas";

// Tipos del dominio empresa (Parte B). Así ve el servidor una empresa y una vacante, sin nombres
// de columnas.

/** La cuenta es de empresa pero todavía no registra su empresa (primer ingreso). */
export class SinEmpresa extends Error {
  constructor() {
    super("La cuenta todavía no tiene empresa");
    this.name = "SinEmpresa";
  }
}

export type Empresa = {
  id: string;
  nombreComercial: string;
  sector: Sector;
  /** Opcional desde D-073: el que cuenta es el de cada sucursal. */
  municipio: string | null;
  descripcion: string | null;
  /** Una sucursal suelta de una marca con más sedes (RF-110). */
  marca: string | null;
  sede: string | null;
  verificada: boolean;
};

/** La empresa vista por uno de sus miembros: incluye sus propios datos de contacto. */
export type MiEmpresa = Empresa & {
  rol: RolEquipo;
  estadoVerificacion: EstadoVerificacion;
  puesto: string | null;
  celular: string | null;
};

/** El RFC que se está verificando (o ya verificado). Solo lo ve el dueño. */
export type RfcDeEmpresa = {
  id: string;
  rfc: string;
  razonSocial: string;
  cpFiscal: string;
  /** Ruta en el bucket privado; la sirve el Worker (nunca va al navegador). */
  constanciaRuta: string | null;
  verificado: boolean;
};

/** Una sucursal (D-045). Toda empresa tiene al menos una, aunque no se lo digamos. */
export type Sucursal = {
  id: string;
  /** "Neza". Nulo mientras la empresa contrata para un solo sucursal. */
  nombreCorto: string | null;
  domicilio: string | null;
  municipio: string | null;
  cp: string | null;
  /** Donde quedó el pin del mapa (D-074), o null si no se puso. */
  latitud: number | null;
  longitud: number | null;
  estadoVerificacion: "pendiente" | "verificada" | "rechazada";
};

export type PersonaDeEquipo = {
  id: string;
  nombre: string | null;
  correo: string;
  rol: RolEquipo;
  puesto: string | null;
  sucursales: string[];
  soyYo: boolean;
};

/** Invitación que mandó la empresa y sigue sin aceptarse. */
export type InvitacionEnviada = {
  id: string;
  correo: string;
  rol: RolEquipo;
  sucursalId: string | null;
  /** Todas las sucursales de la invitación, la primera incluida (D-103). */
  sucursalIds: string[];
  venceEn: string;
};

/** Invitación para quien tiene la sesión. */
export type InvitacionRecibida = {
  id: string;
  empresa: string;
  sucursal: string | null;
  rol: RolEquipo;
  venceEn: string;
};

export type SolicitudRecibida = { id: string; nombre: string | null; correo: string };

export type MiSolicitud = { empresa: string; estado: "pendiente" | "aceptada" | "rechazada" };

/** La última respuesta de InariMex sobre la empresa completa. */
export type Resolucion = {
  resultado: "enviada" | "aprobada" | "correccion_pedida" | "rechazada";
  nota: string | null;
  fecha: string;
};

export type Vacante = {
  id: string;
  empresaId: string;
  /** Sucursal a la que pertenece la vacante (RF-110). Siempre tiene una. */
  sucursalId: string;
  titulo: string;
  sector: Sector;
  area: string | null;
  plazas: number;
  descripcion: string | null;
  sueldoMin: number | null;
  sueldoMax: number | null;
  /** Tiempo completo, medio tiempo o por horas (RF-106). La base la pone en `tiempo_completo` por defecto. */
  jornada: Jornada;
  /** Horas a la semana, o null si no se dijo. */
  horasSemana: number | null;
  /** Campos propios del sector de la vacante (RF-111), o null si aún no se llenan. Se lee según `sector`. */
  camposSector: CamposSector | null;
  turno: Turno | null;
  horario: string | null;
  contrato: Contrato | null;
  prestaciones: Prestacion[];
  municipio: string | null;
  direccion: string | null;
  mostrarDireccion: boolean;
  escolaridadMin: Grado | null;
  experienciaMinMeses: number;
  habilidades: string[];
  pideVideo: boolean;
  preguntaVideo: string | null;
  estado: EstadoVacante;
  publicadaEn: string | null;
  venceEn: string | null;
  slug: string | null;
  creadoEn: string;
};

/** Lo que el repositorio acepta guardar: nunca estado, fechas, slug ni empresa. */
export type CamposVacante = Partial<
  Omit<Vacante, "id" | "empresaId" | "estado" | "publicadaEn" | "venceEn" | "slug" | "creadoEn">
> & { sucursalId?: string };

/** Estados de la postulación (ARQUITECTURA 6.3). Los define C (D-026). */
export type EstadoPostulacion =
  | "enviada"
  | "vista"
  | "en_revision"
  | "entrevista"
  | "contratado"
  | "descartado"
  | "retirada";

/** Un renglón de la bandeja (RF-40): lo mínimo del candidato para decidir a quién abrir. */
export type Postulante = {
  postulacionId: string;
  candidatoId: string;
  estado: EstadoPostulacion;
  coincidencia: number;
  postuladoEn: string;
  nombre: string | null;
  municipio: string | null;
  puestoDeseado: string | null;
  tieneFoto: boolean;
  /** "Enfermera en Hospital X" de su experiencia más reciente, o null si no tiene. */
  ultimaExperiencia: string | null;
  mesesExperiencia: number;
  sinExperiencia: boolean;
  /** RN-15: null = la vacante no tenía preguntas; false = "No cumple" (no se rechaza, se marca). */
  cumpleDescarte: boolean | null;
};

/** El CV que ve la empresa de quien se postuló (RF-41). Sin celular ni correo (D-062). */
export type CvDePostulante = {
  nombre: string | null;
  sector: Sector | null;
  /** Ruta de su foto en el bucket privado; la sirve el Worker (nunca va al navegador). */
  fotoRuta: string | null;
  municipio: string | null;
  puestoDeseado: string | null;
  resumen: string | null;
  sueldoMin: number | null;
  sueldoMax: number | null;
  turnos: Turno[];
  habilidades: string[];
  idiomas: string[];
  sinExperiencia: boolean;
  experiencias: {
    puesto: string;
    empresa: string;
    inicio: string;
    fin: string | null;
    actividades: string | null;
  }[];
  formaciones: { grado: Grado; escuela: string; carrera: string | null }[];
  certificaciones: { nombre: string; emisor: string | null }[];
};

/** Se entrega solo cuando el candidato confirmó una entrevista (RN-29). */
export type ContactoDePostulante = { celular: string | null; correo: string | null };

export type PasoDelProceso = { estado: EstadoPostulacion; nota: string | null; fecha: string };

// --- Fase 3 ---

/** Una respuesta de descarte del postulante (RF-41). La respuesta esperada nunca sale al navegador. */
export type RespuestaDescarte = { pregunta: string; respuesta: boolean };

/** Una nota interna del equipo sobre el proceso (RF-41). Son datos personales (EMPRESA-CIERRE 4.4). */
export type NotaInterna = {
  id: string;
  texto: string;
  autor: string | null;
  mia: boolean;
  creadoEn: string;
};

/** Un mensaje del hilo de la postulación (RF-115). */
export type MensajeHilo = {
  id: string;
  mio: boolean;
  autorRol: "candidato" | "empresa";
  texto: string;
  alertaContacto: boolean;
  creadoEn: string;
};

export type ModalidadEntrevista = "presencial" | "llamada" | "videollamada";
export type EstadoEntrevista =
  | "propuesta"
  | "confirmada"
  | "cambio_pedido"
  | "cancelada"
  | "realizada"
  | "no_se_presento";

export type EstadoSolicitudHeadhunting =
  | "recibida"
  | "en_busqueda"
  | "terna_lista"
  | "cerrada"
  | "cancelada";

/** Una solicitud de headhunting de la empresa (RF-70). La atiende Luis. */
export type SolicitudHeadhunting = {
  id: string;
  puesto: string;
  sector: Sector;
  plazas: number;
  sueldoMin: number | null;
  sueldoMax: number | null;
  detalles: string;
  estado: EstadoSolicitudHeadhunting;
  creadoEn: string;
};

/** Un perfil de la terna que arma Luis (RF-72). */
export type PerfilTerna = {
  posicion: number;
  nombre: string;
  resumen: string;
  respuesta: "interesa" | "no_interesa" | null;
};

/** Un plan del catálogo (RF-50). Null en un límite = ilimitado. Precios de ejemplo hasta P-08. */
export type PlanDelCatalogo = {
  id: string;
  nombre: string;
  precioCentavos: number;
  vacantesMax: number | null;
  perfilesMes: number | null;
  usuariosMax: number | null;
  destacadas: number;
  exploracion: boolean;
  incluyePrueba: boolean;
};

/** El plan de la empresa ahora: estado, límites y uso del mes (RF-50, RF-51). */
export type EstadoDelPlan = {
  estado: "sin_plan" | "prueba" | "activo" | "pago_pendiente" | "vencido" | "en_disputa";
  venceEn: string | null;
  planId: string | null;
  planNombre: string | null;
  soyDueno: boolean;
  pruebaUsada: boolean;
  vacantesMax: number | null;
  perfilesMes: number | null;
  usuariosMax: number | null;
  exploracion: boolean;
  vacantesActivas: number;
  perfilesMesUsados: number;
  usuarios: number;
};

/** Un resultado de la base de talentos (RF-45). Resumen sin contacto. */
export type ResumenTalento = {
  candidatoId: string;
  nombre: string | null;
  municipio: string | null;
  puestoDeseado: string | null;
  sector: Sector | null;
  sinExperiencia: boolean;
  sueldoMin: number | null;
  sueldoMax: number | null;
  turnos: Turno[];
  habilidades: string[];
  disponibilidad: string | null;
  /** Encaja con los filtros blandos (turno y sueldo). */
  cumple: boolean;
  /** Ya está en una lista guardada de la empresa. */
  guardado: boolean;
  /** La empresa ya abrió su CV en los últimos 30 días (no vuelve a gastar del límite). */
  yaAbierto: boolean;
};

// --- Fase 4 ---

/** Métricas de una vacante (EMPRESA-CIERRE 4.5). Solo conteos, nunca datos de una persona. */
export type EstadisticasVacante = {
  vistas: number;
  postulaciones: number;
  cumplenDescarte: number;
  /** Si la vacante no tiene preguntas de descarte, el conteo de arriba no aplica. */
  tienePreguntas: boolean;
  porEtapa: Record<EstadoPostulacion, number>;
  /** Minutos promedio a la primera respuesta, o null si aún no responden ninguna. */
  minutosPrimeraRespuesta: number | null;
  contratados: number;
  plazas: number;
};

/** Un reporte que pausó a la empresa, como lo ve ella (EMPRESA-CIERRE 3.3). Sin quién reportó. */
export type ReportePausa = {
  id: string;
  nivel: "peligro" | "engano" | "otro";
  motivo: string;
  afecta: "vacante" | "sucursal";
  afectado: string;
  estadoSeguridad: string;
  ocurrioEn: string | null;
  creadoEn: string;
  respondido: boolean;
};

/** Una solicitud de factura (EMPRESA-CIERRE 5.3). La crea C al pagar; Luis sube el PDF y el XML. */
export type SolicitudFactura = {
  id: string;
  estado: "pendiente" | "lista";
  subtotalCentavos: number;
  ivaCentavos: number;
  creadoEn: string;
  listaEn: string | null;
  tienePdf: boolean;
  tieneXml: boolean;
};

/** Los datos fiscales para la pantalla de Pagos. Solo el dueño. */
export type DatosFactura = {
  rfcId: string;
  rfc: string;
  razonSocial: string;
  usoCfdi: string | null;
};

/** Qué tan seguido responde la empresa en 30 días (EMPRESA-CIERRE 4.5). Base de la insignia. */
export type TasaDeRespuesta = {
  total: number;
  respondidas: number;
  porcentaje: number;
};

/** Un CV abierto, en el registro del dueño (EMPRESA-CIERRE 4.4, regla 11). Sin contacto. */
export type CvAbierto = {
  id: number;
  candidatoId: string;
  candidato: string | null;
  /** Quién lo abrió; null si esa persona ya salió de la empresa. */
  quien: string | null;
  sucursal: string | null;
  origen: "postulacion" | "base";
  fecha: string;
};

/** Un renglón del comparativo entre sucursales (EMPRESA-REGISTRO 4). Solo lo ve el dueño. */
export type ComparativoSucursal = {
  sucursalId: string;
  nombreCorto: string | null;
  municipio: string | null;
  vacantesActivas: number;
  postulaciones: number;
  contratados: number;
  minutosPrimeraRespuesta: number | null;
};

/** Una entrevista de la postulación (RF-43). Puede haber varias ("Primera", "Segunda"…). */
export type Entrevista = {
  id: string;
  numero: number;
  modalidad: ModalidadEntrevista;
  iniciaEn: string;
  duracionMin: number;
  enlace: string | null;
  quienRecibe: string | null;
  indicaciones: string | null;
  estado: EstadoEntrevista;
  respuesta: string | null;
  confirmadaEn: string | null;
  cambiosHorario: number;
};
