import type { Sector } from "@inarimex/esquemas";

// Puestos que se tocan en vez de escribirse (primer paso del candidato y "Vacantes cerca de ti").
// Siempre se puede escribir otro.
export const PUESTOS_SUGERIDOS: Record<Sector, readonly string[]> = {
  salud: [
    "Enfermera general",
    "Auxiliar de enfermería",
    "Recepcionista",
    "Camillero",
    "Químico",
    "Farmacia",
  ],
  restaurantes: ["Mesero", "Cocinero", "Ayudante de cocina", "Barista", "Cajero", "Lavaloza"],
  escuelas: [
    "Maestra de primaria",
    "Maestro de inglés",
    "Educadora",
    "Prefecto",
    "Administrativo",
    "Intendencia",
  ],
};

export const TEXTO_SECTOR: Record<Sector, { titulo: string; texto: string }> = {
  salud: { titulo: "Salud", texto: "Clínicas, hospitales, consultorios y farmacias" },
  restaurantes: { titulo: "Restaurantes", texto: "Cocinas, fondas, cafeterías y bares" },
  escuelas: { titulo: "Escuelas", texto: "Kínder, primarias, secundarias y colegios" },
};
