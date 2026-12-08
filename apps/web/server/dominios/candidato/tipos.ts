import type {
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
  diseno: Diseno;
  visible: boolean;
  experiencias: Experiencia[];
  formaciones: Formacion[];
  certificaciones: Certificacion[];
};

export type CamposPerfil = Partial<
  Pick<
    Cv,
    "celular" | "municipio" | "sector" | "puestoDeseado" | "sinExperiencia" | "diseno" | "visible"
  >
> &
  Partial<DatosCvPuesto>;

/** Tabla hija del CV con renglones que el candidato agrega y borra. */
export type TipoRenglon = "experiencias" | "formaciones" | "certificaciones";
