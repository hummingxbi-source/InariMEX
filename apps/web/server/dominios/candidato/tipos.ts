import type {
  CamposSectorCv,
  DatosCertificacion,
  DatosCvPuesto,
  DatosExperiencia,
  DatosFormacion,
  Diseno,
  Disponibilidad,
  Sector,
  Turno,
} from "@inarimex/esquemas";

// Tipos del dominio candidato (Parte A). Así ve el servidor un CV, sin nombres de columnas.

/**
 * La base no reconoce la cuenta como candidato: la cuenta ya no existe o no tiene ese rol.
 * Pasa, por ejemplo, con una sesión de antes de reiniciar la base local.
 */
export class SinPerfilDeCandidato extends Error {
  constructor() {
    super("La cuenta no tiene perfil de candidato");
    this.name = "SinPerfilDeCandidato";
  }
}

export type Experiencia = DatosExperiencia & { id: string };
export type Formacion = DatosFormacion & { id: string };
export type Certificacion = DatosCertificacion & { id: string };

export type Cv = {
  candidatoId: string;
  nombre: string | null;
  correo: string | null;
  celular: string | null;
  municipio: string | null;
  /** Solo para calcular la distancia (RF-108). La empresa no los ve ni salen en el CV impreso. */
  codigoPostal: string | null;
  colonia: string | null;
  sector: Sector | null;
  puestoDeseado: string | null;
  tieneFoto: boolean;
  /** Ruta interna de la foto en el bucket. Nunca se manda al navegador. */
  fotoRuta: string | null;
  sinExperiencia: boolean;
  sueldoMin: number | null;
  sueldoMax: number | null;
  turnos: Turno[];
  disponibilidad: Disponibilidad | null;
  trasladoMin: number | null;
  habilidades: string[];
  idiomas: string[];
  resumen: string | null;
  /** Lo propio de su sector (D-134). Nulo si todavía no elige sector. */
  camposSector: CamposSectorCv | null;
  diseno: Diseno;
  visible: boolean;
  experiencias: Experiencia[];
  formaciones: Formacion[];
  certificaciones: Certificacion[];
};

export type CamposPerfil = Partial<
  Pick<
    Cv,
    | "celular"
    | "municipio"
    | "codigoPostal"
    | "colonia"
    | "sector"
    | "puestoDeseado"
    | "sinExperiencia"
    | "camposSector"
    | "diseno"
    | "visible"
  >
> &
  Partial<DatosCvPuesto>;

/** Tabla hija del CV con renglones que el candidato agrega y borra. */
export type TipoRenglon = "experiencias" | "formaciones" | "certificaciones";

/** Estados de la postulación (ARQUITECTURA 6.3, RN-18). Los define C (D-026). */
export const ESTADOS_POSTULACION = [
  "enviada",
  "vista",
  "en_revision",
  "entrevista",
  "contratado",
  "descartado",
  "retirada",
] as const;
export type EstadoPostulacion = (typeof ESTADOS_POSTULACION)[number];

/** Una postulación del candidato con lo que necesita ver de la vacante (RF-36). */
export type PostulacionResumen = {
  id: string;
  vacanteId: string;
  estado: EstadoPostulacion;
  coincidencia: number;
  creadaEn: string;
  actualizadaEn: string;
  titulo: string;
  empresaNombre: string;
  municipio: string | null;
  sueldoMin: number | null;
  sueldoMax: number | null;
  turno: Turno | null;
  /** Sigue publicada y vigente: se puede abrir su detalle. */
  vacanteAbierta: boolean;
};

/** Una pregunta de Sí o No de la vacante. Lo que la empresa espera nunca se lee aquí (D-041). */
export type PreguntaDeVacante = { id: string; texto: string };

/** Un paso de la línea de tiempo. Sin quién de la empresa lo hizo: solo si fue la empresa. */
export type EventoPostulacion = {
  postulacionId: string;
  estado: EstadoPostulacion;
  nota: string | null;
  porEmpresa: boolean;
  fecha: string;
};

/** Un mensaje entre el candidato y la empresa (RF-115). */
export type MensajeDelHilo = {
  id: string;
  /** Lo escribió el candidato. */
  mio: boolean;
  texto: string;
  /** La base vio algo que parece un teléfono, un correo o un enlace. Avisa, no bloquea. */
  alertaContacto: boolean;
  /** De la empresa, y todavía no lo abría. */
  sinLeer: boolean;
  fecha: string;
};

/** Una entrevista del candidato, tal como la entrega la base (RF-43, D-182). */
export type DatosDeLaEntrevista = {
  id: string;
  modalidad: "presencial" | "llamada" | "videollamada";
  iniciaEn: string;
  duracionMin: number;
  /** "Neza", si la empresa tiene varias. */
  sucursal: string | null;
  /** null si no es en persona o si está en pausa. */
  domicilio: string | null;
  /** Luis ya revisó ese domicilio (RN-28). */
  domicilioVerificado: boolean;
  enlace: string | null;
  quienRecibe: string | null;
  indicaciones: string | null;
  estado:
    | "propuesta"
    | "confirmada"
    | "cambio_pedido"
    | "cancelada"
    | "realizada"
    | "no_se_presento";
  /** Falso después de dos cambios de hora: la empresa ya no la puede mover. */
  puedePedirCambio: boolean;
  /** En pausa por seguridad: no hay que ir. */
  enPausa: boolean;
};

/** Una invitación a postularse, sin contestar y sin vencer, tal como la guarda B (RF-116). */
export type DatosDeLaInvitacion = Pick<
  DatosDeLaEmpresa,
  "nombreComercial" | "nombreCorto" | "nombrePropio"
> & {
  id: string;
  vacanteId: string;
  titulo: string;
  tieneLogo: boolean;
  venceEn: string;
};

/** La empresa y la sucursal de una vacante, tal como las guarda B (D-061). */
export type DatosDeLaEmpresa = {
  nombreComercial: string;
  /** "Neza". null mientras la empresa tiene un solo local. */
  nombreCorto: string | null;
  /** "Señor Frog's", cuando la sucursal no se llama como la organización. */
  nombrePropio: string | null;
  domicilio: string | null;
  verificada: boolean;
  /** Luis ya revisó el domicilio de esa sucursal (RN-28). */
  domicilioVerificado: boolean;
};

/** La empresa de una vacante con todo lo que tiene abierto, tal como lo guarda B (D-137). */
export type DatosDelPerfil = {
  nombreComercial: string;
  sector: Sector;
  descripcion: string | null;
  tieneLogo: boolean;
  verificada: boolean;
  /** La sucursal de la vacante desde la que se abrió el perfil. */
  sucursalId: string;
  sucursales: {
    id: string;
    nombreCorto: string | null;
    nombrePropio: string | null;
    domicilio: string | null;
    municipio: string | null;
    domicilioVerificado: boolean;
  }[];
  vacantes: (VacanteDelPerfil & { sucursalId: string })[];
};

export type VacanteDelPerfil = {
  id: string;
  titulo: string;
  municipio: string | null;
  sueldoMin: number | null;
  sueldoMax: number | null;
  turno: Turno | null;
};

/** Una compra del CV en PDF (RF-13, D-185). El estado lo pone la pasarela. */
export type CompraDeCv = {
  id: string;
  estado: "pendiente" | "pagada" | "rechazada";
  /** "contratado": sin costo, por haber sido contratado en InariMex (apagado hasta que Luis diga). */
  origen: "pago" | "contratado";
  montoCentavos: number;
  pagadaEn: string | null;
  /** Hasta cuándo se puede descargar. */
  vigenteHasta: string | null;
  creadaEn: string;
  /** Qué versión del CV es: cambia con el contenido, el diseño o la foto. */
  huella: string;
  diseno: Diseno;
};
