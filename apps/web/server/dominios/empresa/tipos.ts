import type {
  Contrato,
  EstadoVacante,
  Grado,
  Prestacion,
  Sector,
  TipoEmpresa,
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
  tipo: TipoEmpresa;
  sector: Sector;
  municipio: string;
  descripcion: string | null;
  verificada: boolean;
};

/** La empresa vista por uno de sus miembros: incluye sus propios datos de contacto. */
export type MiEmpresa = Empresa & {
  puesto: string | null;
  celular: string | null;
};

export type Vacante = {
  id: string;
  empresaId: string;
  titulo: string;
  sector: Sector;
  area: string | null;
  plazas: number;
  descripcion: string | null;
  sueldoMin: number | null;
  sueldoMax: number | null;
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
>;
