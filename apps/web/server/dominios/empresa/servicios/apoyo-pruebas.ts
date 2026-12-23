import type { RepositorioEmpresa } from "../repositorios/empresa";
import type { RepositorioVacantes } from "../repositorios/vacantes";
import { CambioRechazado } from "../repositorios/vacantes";
import type { CamposVacante, MiEmpresa, Vacante } from "../tipos";

// Solo para pruebas: repositorios en memoria que respetan al dueño igual que RLS.

export const LAURA = "11111111-0000-4000-8000-000000000001";
export const MARIO = "11111111-0000-4000-8000-000000000002";
export const CLINICA = "22222222-0000-4000-8000-000000000001";
export const AJENA = "22222222-0000-4000-8000-000000000002";

export function empresaDe(id = CLINICA): MiEmpresa {
  return {
    id,
    nombreComercial: "Clínica Ficticia",
    sector: "salud",
    municipio: "Metepec",
    descripcion: null,
    marca: null,
    sede: null,
    verificada: true,
    estadoVerificacion: "verificada",
    rol: "dueno",
    puesto: "Recursos humanos",
    celular: "5500000101",
  };
}

export function vacanteDe(campos: Partial<Vacante> = {}): Vacante {
  return {
    id: "33333333-0000-4000-8000-000000000001",
    empresaId: CLINICA,
    sucursalId: "33330000-0000-4000-8000-000000000001",
    titulo: "Enfermera general",
    sector: "salud",
    area: null,
    plazas: 1,
    descripcion: "Atención a pacientes en piso, toma de signos vitales y curaciones.",
    sueldoMin: 14000,
    sueldoMax: 17000,
    jornada: "tiempo_completo",
    horasSemana: null,
    camposSector: null,
    turno: "matutino",
    horario: null,
    contrato: "planta",
    prestaciones: [],
    municipio: "Metepec",
    direccion: null,
    mostrarDireccion: false,
    escolaridadMin: null,
    experienciaMinMeses: 0,
    habilidades: [],
    pideVideo: false,
    preguntaVideo: null,
    estado: "borrador",
    publicadaEn: null,
    venceEn: null,
    slug: null,
    creadoEn: "2026-12-09T10:00:00Z",
    ...campos,
  };
}

/** Empresas por usuario: LAURA tiene CLINICA; MARIO no tiene empresa. */
export function repoEmpresaFalso(
  mias: Record<string, MiEmpresa | null> = { [LAURA]: empresaDe() },
) {
  const llamadas: string[] = [];
  const repo: RepositorioEmpresa = {
    async obtenerMia(usuarioId) {
      return mias[usuarioId] ?? null;
    },
    async crear(id, datos) {
      llamadas.push(`crear:${id}:${datos.nombreComercial}`);
    },
    async actualizar(id, datos) {
      llamadas.push(`actualizar:${id}:${datos.nombreComercial}`);
    },
    async actualizarContacto(usuarioId, c) {
      llamadas.push(`contacto:${usuarioId}:${c.celular}`);
    },
  };
  return { repo, llamadas };
}

export function repoVacantesFalso(
  iniciales: Vacante[] = [],
  estadoTrasPublicar = "publicada",
  pista?: string,
) {
  const vacantes = new Map(iniciales.map((v) => [v.id, v]));
  const preguntas = new Map<string, { texto: string; respuestaEsperada: boolean }[]>();
  const llamadas: string[] = [];
  const repo: RepositorioVacantes = {
    async obtener(id) {
      return vacantes.get(id) ?? null;
    },
    async listarDeEmpresa(empresaId, limite) {
      llamadas.push(`listar:${limite}`);
      return [...vacantes.values()].filter((v) => v.empresaId === empresaId).slice(0, limite);
    },
    async crear(id, empresaId, campos: CamposVacante) {
      llamadas.push(`crear:${empresaId}`);
      vacantes.set(id, vacanteDe({ ...campos, id, empresaId }));
    },
    async actualizar(id, campos) {
      llamadas.push(`actualizar:${id}`);
      const actual = vacantes.get(id);
      if (actual) vacantes.set(id, { ...actual, ...campos });
    },
    async cambiarEstado(id, estado) {
      llamadas.push(`estado:${estado}`);
      if (pista) throw new CambioRechazado(pista);
      const actual = vacantes.get(id);
      if (!actual) throw new CambioRechazado();
      const final = (estado === "publicada" ? estadoTrasPublicar : estado) as Vacante["estado"];
      vacantes.set(id, { ...actual, estado: final });
      return final;
    },

    async renovar(id) {
      llamadas.push(`renovar:${id}`);
      if (pista) throw new CambioRechazado(pista);
      return new Date(Date.now() + 30 * 86_400_000).toISOString();
    },
    async tieneCambiosPorRevisar() {
      return false;
    },
    async preguntasDe(vacanteId) {
      return preguntas.get(vacanteId) ?? [];
    },
    async reemplazarPreguntas(vacanteId, nuevas) {
      llamadas.push(`preguntas:${vacanteId}:${nuevas.length}`);
      if (pista === "ya_hay_postulantes") throw new CambioRechazado("ya_hay_postulantes");
      preguntas.set(vacanteId, nuevas);
    },
    async borrarBorrador(id) {
      llamadas.push(`borrar:${id}`);
      const actual = vacantes.get(id);
      if (actual?.estado !== "borrador") return false;
      vacantes.delete(id);
      return true;
    },
    async listarPublicadas(limite) {
      llamadas.push(`publicadas:${limite}`);
      return [...vacantes.values()]
        .filter((v) => v.estado === "publicada")
        .map((v) => ({ ...v, empresaNombre: "Clínica Ficticia", empresaTieneLogo: false }));
    },
  };
  return { repo, vacantes, llamadas };
}
