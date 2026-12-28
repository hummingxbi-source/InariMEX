import type {
  DatosMoverHeadhunting,
  DatosPersonaDeTerna,
  EstadoHeadhunting,
  Sector,
} from "@inarimex/esquemas";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import { fallo } from "./verificacion";

export type EsperaHeadhunting = "headhunting" | "terna_contestada";

export type SolicitudEnLista = {
  id: string;
  empresaId: string;
  empresa: string;
  puesto: string;
  plazas: number;
  estado: EstadoHeadhunting;
  /** Null: no espera nada de un administrador. */
  espera: EsperaHeadhunting | null;
  desde: string | null;
  /** Quien empezó la búsqueda. */
  responsable: string | null;
  creadoEn: string;
};

export type PersonaDeTerna = {
  posicion: number;
  nombre: string;
  resumen: string;
  respuesta: "interesa" | "no_interesa" | null;
  /** Null: no tiene cuenta. */
  candidatoId: string | null;
};

export type Seguimiento = {
  id: number;
  /** Null: es solo una nota. */
  estado: Exclude<EstadoHeadhunting, "recibida"> | null;
  resultado: "ganada" | "perdida" | null;
  nota: string | null;
  mensaje: string | null;
  autor: string | null;
  fecha: string;
};

export type Solicitud = {
  id: string;
  puesto: string;
  sector: Sector;
  plazas: number;
  sueldoMin: number | null;
  sueldoMax: number | null;
  detalles: string;
  estado: EstadoHeadhunting;
  creadoEn: string;
  empresa: { id: string; nombre: string };
  sucursal: string | null;
  municipio: string | null;
  pidio: { id: string; nombre: string | null } | null;
  terna: PersonaDeTerna[];
  /** De lo más nuevo a lo más viejo. */
  seguimiento: Seguimiento[];
};

type Fila = Record<string, unknown>;

/** Con el token del administrador: la base exige su segundo factor. */
export function crearRepositorioHeadhunting(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
) {
  return {
    /** Primero lo que espera respuesta, luego lo abierto y al final lo cerrado. */
    async lista(): Promise<SolicitudEnLista[]> {
      const { data, error } = await cliente.rpc("lista_headhunting");
      if (error) fallo("lista_headhunting", error);
      return ((data ?? []) as Fila[]).map(
        ({ empresa_id, creado_en, ...f }) =>
          ({ ...f, empresaId: empresa_id, creadoEn: creado_en }) as SolicitudEnLista,
      );
    },

    async ver(id: string): Promise<Solicitud | null> {
      const { data, error } = await cliente.rpc("ver_headhunting", { p_id: id });
      if (error) fallo("ver_headhunting", error);
      if (!data) return null;
      const { sueldo_min, sueldo_max, creado_en, terna, seguimiento, ...f } = data as Fila;
      return {
        ...f,
        sueldoMin: sueldo_min,
        sueldoMax: sueldo_max,
        creadoEn: creado_en,
        terna: (terna as Fila[]).map(({ candidato_id, ...t }) => ({
          ...t,
          candidatoId: candidato_id,
        })),
        seguimiento: (seguimiento as Fila[]).map(({ creado_en: fecha, ...s }) => ({ ...s, fecha })),
      } as Solicitud;
    },

    async mover(id: string, d: DatosMoverHeadhunting): Promise<void> {
      const { error } = await cliente.rpc("mover_headhunting", {
        p_id: id,
        p_de: d.de,
        p_a: d.a,
        p_resultado: d.resultado ?? null,
        p_nota: d.nota || null,
        p_mensaje: d.mensaje || null,
      });
      if (error) fallo("mover_headhunting", error);
    },

    async poner(id: string, d: DatosPersonaDeTerna): Promise<void> {
      const { error } = await cliente.rpc("poner_en_terna", {
        p_id: id,
        p_nombre: d.nombre,
        p_resumen: d.resumen,
        p_correo: d.correo || null,
        p_de_acuerdo: d.deAcuerdo,
      });
      if (error) fallo("poner_en_terna", error);
    },

    async quitar(id: string, posicion: number): Promise<void> {
      const { error } = await cliente.rpc("quitar_de_terna", { p_id: id, p_posicion: posicion });
      if (error) fallo("quitar_de_terna", error);
    },

    async anotar(id: string, nota: string): Promise<void> {
      const { error } = await cliente.rpc("anotar_headhunting", { p_id: id, p_nota: nota });
      if (error) fallo("anotar_headhunting", error);
    },
  };
}

export type RepositorioHeadhunting = ReturnType<typeof crearRepositorioHeadhunting>;
