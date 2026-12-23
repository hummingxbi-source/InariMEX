import type { Lista } from "@inarimex/esquemas";
import type { crearRepositorioExportar, RenglonExportado } from "../repositorios/exportar";

/** Qué columnas salen y en qué orden. Lo que no esté aquí no sale, aunque la base lo mande. */
const COLUMNAS: Record<Lista, Record<string, string>> = {
  candidatos: {
    nombre: "Nombre",
    correo: "Correo",
    correo_confirmado: "Correo confirmado",
    estado: "Cuenta",
    sector: "Sector",
    puesto: "Puesto que busca",
    municipio: "Municipio",
    postulaciones: "Postulaciones",
    registro: "Se registró",
  },
  empresas: {
    nombre: "Empresa",
    tipo: "Tipo",
    sector: "Sector",
    municipio: "Municipio",
    verificacion: "Verificación",
    seguridad: "Seguridad",
    plan: "Plan",
    dueno: "Dueño",
    correo: "Correo",
    sucursales: "Sucursales",
    vacantes: "Vacantes",
    registro: "Se registró",
  },
  vacantes: {
    titulo: "Vacante",
    empresa: "Empresa",
    sucursal: "Sucursal",
    sector: "Sector",
    municipio: "Municipio",
    estado: "Estado",
    seguridad: "Seguridad",
    plazas: "Plazas",
    sueldo_min: "Sueldo desde",
    sueldo_max: "Sueldo hasta",
    postulaciones: "Postulaciones",
    creada: "Creada",
    publicada: "Publicada",
    vence: "Vence",
  },
};

/**
 * Una celda. Los textos los escribe cualquiera: si empiezan como fórmula, Excel la ejecutaría al
 * abrir el archivo, así que llevan un apóstrofo adelante.
 */
function celda(valor: RenglonExportado[string] | undefined): string {
  if (valor === null || valor === undefined) return "";
  if (typeof valor === "boolean") return valor ? "Sí" : "No";
  if (typeof valor === "number") return String(valor);
  const texto = /^\s*[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
  return /[",\r\n]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto;
}

export function aCsv(columnas: Record<string, string>, renglones: RenglonExportado[]): string {
  const claves = Object.keys(columnas);
  const lineas = [
    Object.values(columnas).join(","),
    ...renglones.map((r) => claves.map((clave) => celda(r[clave])).join(",")),
  ];
  // La marca del inicio le dice a Excel que es UTF-8; sin ella, los acentos salen mal.
  return `\uFEFF${lineas.join("\r\n")}\r\n`;
}

export function crearServicioExportar(
  repo: ReturnType<typeof crearRepositorioExportar>,
  ahora = () => new Date(),
) {
  return {
    async csv(lista: Lista) {
      const contenido = aCsv(COLUMNAS[lista], await repo.lista(lista));
      const dia = ahora().toLocaleDateString("sv-SE", { timeZone: "America/Mexico_City" });
      return { nombre: `inarimex-${lista}-${dia}.csv`, contenido };
    },
  };
}
