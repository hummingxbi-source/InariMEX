import type { SupabaseClient } from "@supabase/supabase-js";
import { NoAutenticado, type Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";

/** La base no aceptó la decisión. `pista` dice qué regla falló (hint). */
export class ResolucionRechazada extends Error {
  constructor(readonly pista: string) {
    super("La base no aceptó la resolución");
    this.name = "ResolucionRechazada";
  }
}

export type TipoRevision = "organizacion" | "sucursal" | "rfc";
export type EstadoVerificacion =
  | "sin_datos"
  | "en_revision"
  | "correccion_pedida"
  | "rechazada"
  | "verificada";

export type EstadoSeguridad = "normal" | "pausada" | "suspendida" | "cierre_solicitado";

export type EnCola = {
  tipo: TipoRevision;
  id: string;
  empresaId: string;
  empresa: string;
  detalle: string;
  /** Desde cuándo espera. */
  desde: string;
};

export type EmpresaRevisada = {
  id: string;
  nombre: string;
  sector: "salud" | "restaurantes" | "escuelas";
  marca: string | null;
  sede: string | null;
  descripcion: string | null;
  estado: EstadoVerificacion;
  seguridad: EstadoSeguridad;
};

/** Un cambio de toda la empresa. */
export type EventoSeguridad = { id: number; estado: string; motivo: string | null; fecha: string };
export type EmpresaEncontrada = {
  id: string;
  nombre: string;
  municipio: string;
  estado: EstadoVerificacion;
  seguridad: EstadoSeguridad;
};

export type RfcRevisado = {
  id: string;
  rfc: string;
  razonSocial: string;
  cpFiscal: string;
  persona: "fisica" | "moral";
  estado: "pendiente" | "verificado" | "rechazado";
  constanciaRuta: string | null;
  actualizadoEn: string;
};

export type SucursalRevisada = {
  id: string;
  nombre: string | null;
  domicilio: string | null;
  municipio: string | null;
  cp: string | null;
  estado: "pendiente" | "verificada" | "rechazada";
  actualizadoEn: string;
};

export type Anotacion = {
  id: number;
  tipo: string;
  resultado: string;
  nota: string | null;
  fecha: string;
  /** Null si es de la empresa completa. */
  parteId: string | null;
};

export type EmpresaCerrada = {
  cerradaEn: string;
  /** Veces que se pausó o suspendió por seguridad, de la más antigua a la más nueva. */
  historial: { objeto: string; estado: string; motivo: string | null; fecha: string }[];
};

/** Un RFC en la lista 69-B del SAT. */
export type EnLista69b = { rfc: string; situacion: "presunto" | "definitivo" };
export type EstadoLista69b = { corte: string | null; revisadaEn: string };
export type Coincidencia69b = EnLista69b & { empresaId: string; empresa: string };

export type Responsable = { nombre: string; puesto: string | null; celular: string | null };
export type Archivo = { nombre: string; actualizadoEn: string };
export type TipoDeDocumento = "frente" | "reverso" | "constancia";
export type BucketDeRevision = "constancias-fiscales" | "identificaciones";

/** Todo con el token del administrador: RLS y Storage exigen su segundo factor. */
export type RepositorioVerificaciones = {
  empresasEnRevision(): Promise<EnCola[]>;
  /** Domicilios y RFC nuevos de empresas ya verificadas. */
  sucursalesPendientes(): Promise<EnCola[]>;
  rfcPendientes(): Promise<EnCola[]>;
  empresa(id: string): Promise<EmpresaRevisada | null>;
  rfcs(empresaId: string): Promise<RfcRevisado[]>;
  sucursales(empresaId: string): Promise<SucursalRevisada[]>;
  /** Lo más nuevo primero. */
  historial(empresaId: string): Promise<Anotacion[]>;
  responsables(empresaId: string): Promise<Responsable[]>;
  /** Otras cuentas con el mismo nombre comercial. */
  mismoNombre(empresaId: string, nombre: string): Promise<string[]>;
  /** Otras cuentas que usaron alguno de estos RFC (la base no deja dos activos). */
  mismoRfc(empresaId: string, rfcs: string[]): Promise<string[]>;
  /** Cuentas ya borradas con alguno de estos RFC (EMPRESA-CIERRE 3.4). */
  cerradasConRfc(rfcs: string[]): Promise<EmpresaCerrada[]>;
  /** Null si todavía no se ha descargado. */
  lista69b(): Promise<EstadoLista69b | null>;
  enLista69b(rfcs: string[]): Promise<EnLista69b[]>;
  /** Empresas verificadas que aparecieron en la lista y nadie ha revisado. */
  coincidencias69b(empresaId?: string): Promise<Coincidencia69b[]>;
  anotarRevision69b(empresaId: string, nota: string): Promise<void>;
  /** Por parte del nombre o por el RFC completo. */
  buscar(texto: string): Promise<EmpresaEncontrada[]>;
  /** Pausadas, suspendidas o en cierre. */
  detenidas(): Promise<EmpresaEncontrada[]>;
  /** Lo más nuevo primero. */
  eventosSeguridad(empresaId: string): Promise<EventoSeguridad[]>;
  cambiarSeguridad(empresaId: string, estado: EstadoSeguridad, motivo: string): Promise<void>;
  resolver(tipo: TipoRevision, id: string, resultado: string, nota: string): Promise<void>;
  anotarLlamada(empresaId: string, resultado: string, nota: string): Promise<void>;
  archivos(bucket: BucketDeRevision, empresaId: string): Promise<Archivo[]>;
  leer(
    bucket: BucketDeRevision,
    ruta: string,
  ): Promise<{ bytes: ArrayBuffer; tipoMime: string } | null>;
  /** Borra y comprueba que ya no estén: Storage no avisa si una regla lo impidió. */
  quitar(bucket: BucketDeRevision, empresaId: string, nombres: string[]): Promise<void>;
  constanciaBorrada(rfcId: string): Promise<void>;
  identificacionBorrada(empresaId: string): Promise<void>;
  /** Deja en la bitácora quién abrió el documento. */
  documentoAbierto(empresaId: string, documento: TipoDeDocumento): Promise<void>;
  /** Empresas ya resueltas que todavía tienen archivos de identificación. */
  resueltasConIdentificacion(): Promise<{ id: string; nombre: string }[]>;
  resueltasConConstancia(): Promise<{ id: string; nombre: string }[]>;
};

const MAXIMO_EN_COLA = 100;
const POR_TANDA = 100;

/** La sesión sigue vigente, pero la cuenta ya no es de administrador (D-088): hay que entrar otra vez. */
const SIN_PERMISO = "sin_permiso";

export function fallo(
  operacion: string,
  error?: { code?: string; hint?: string | null } | null,
): never {
  if (error?.hint === SIN_PERMISO) throw new NoAutenticado();
  if (error?.hint && /^[a-z_]+$/.test(error.hint)) throw new ResolucionRechazada(error.hint);
  // Sin nombres, RFC ni rutas (RNF-38).
  console.error("admin_verificacion_fallo", { operacion, codigo: error?.code });
  throw new Error(`Falló ${operacion}`);
}

/** `ilike` sin comodines: compara el nombre completo sin importar mayúsculas. */
const literal = (texto: string) => texto.replace(/[\\%_]/g, (c) => `\\${c}`);

const COLUMNAS_EMPRESA = "id, nombre_comercial, municipio, estado_verificacion, estado_seguridad";
type FilaEmpresa = {
  id: string;
  nombre_comercial: string;
  municipio: string;
  estado_verificacion: EstadoVerificacion;
  estado_seguridad: EstadoSeguridad;
};
const comoEncontrada = (e: FilaEmpresa): EmpresaEncontrada => ({
  id: e.id,
  nombre: e.nombre_comercial,
  municipio: e.municipio,
  estado: e.estado_verificacion,
  seguridad: e.estado_seguridad,
});

export type ConEmpresa = { organizaciones: { nombre_comercial: string } };

export function crearRepositorioVerificaciones(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioVerificaciones {
  async function archivos(bucket: BucketDeRevision, empresaId: string): Promise<Archivo[]> {
    const { data, error } = await cliente.storage.from(bucket).list(empresaId, { limit: 100 });
    if (error) fallo("listar_archivos");
    return (data ?? [])
      .filter((o) => o.id)
      .map((o) => ({ nombre: o.name, actualizadoEn: o.updated_at ?? o.created_at ?? "" }));
  }

  return {
    archivos,

    async empresasEnRevision() {
      const { data, error } = await cliente
        .from("organizaciones")
        .select("id, nombre_comercial, municipio, actualizado_en")
        .eq("estado_verificacion", "en_revision")
        .order("actualizado_en", { ascending: true })
        .limit(MAXIMO_EN_COLA);
      if (error) fallo("cola_empresas", error);
      if (!data?.length) return [];
      const envios = await cliente
        .from("verificaciones")
        .select("organizacion_id, creado_en")
        .in(
          "organizacion_id",
          data.map((e) => e.id),
        )
        .eq("tipo", "resolucion")
        .eq("resultado", "enviada")
        .order("creado_en", { ascending: true });
      if (envios.error) fallo("cola_envios", envios.error);
      // Queda el último envío de cada una.
      const enviada = new Map((envios.data ?? []).map((v) => [v.organizacion_id, v.creado_en]));
      return data.map((e) => ({
        tipo: "organizacion" as const,
        id: e.id,
        empresaId: e.id,
        empresa: e.nombre_comercial,
        detalle: e.municipio,
        desde: enviada.get(e.id) ?? e.actualizado_en,
      }));
    },

    async sucursalesPendientes() {
      const { data, error } = await cliente
        .from("sucursales")
        .select(
          "id, organizacion_id, nombre_corto, municipio, actualizado_en, organizaciones!sucursales_organizacion_id_fkey!inner(nombre_comercial)",
        )
        .eq("estado_verificacion", "pendiente")
        .eq("estado", "activa")
        .not("domicilio", "is", null)
        .not("cp", "is", null)
        .eq("organizaciones.estado_verificacion", "verificada")
        .order("actualizado_en", { ascending: true })
        .limit(MAXIMO_EN_COLA);
      if (error) fallo("cola_sucursales", error);
      return (data ?? []).map((s) => ({
        tipo: "sucursal" as const,
        id: s.id,
        empresaId: s.organizacion_id,
        empresa: (s as unknown as ConEmpresa).organizaciones.nombre_comercial,
        detalle: s.nombre_corto ?? s.municipio ?? "",
        desde: s.actualizado_en,
      }));
    },

    async rfcPendientes() {
      const { data, error } = await cliente
        .from("organizacion_rfc")
        .select(
          "id, organizacion_id, rfc, actualizado_en, organizaciones!organizacion_rfc_organizacion_id_fkey!inner(nombre_comercial)",
        )
        .eq("estado", "pendiente")
        .not("constancia_path", "is", null)
        .eq("organizaciones.estado_verificacion", "verificada")
        .order("actualizado_en", { ascending: true })
        .limit(MAXIMO_EN_COLA);
      if (error) fallo("cola_rfc", error);
      return (data ?? []).map((r) => ({
        tipo: "rfc" as const,
        id: r.id,
        empresaId: r.organizacion_id,
        empresa: (r as unknown as ConEmpresa).organizaciones.nombre_comercial,
        detalle: r.rfc,
        desde: r.actualizado_en,
      }));
    },

    async empresa(id) {
      const { data, error } = await cliente
        .from("organizaciones")
        .select(
          "id, nombre_comercial, sector, marca, sede, descripcion, estado_verificacion, estado_seguridad",
        )
        .eq("id", id)
        .maybeSingle();
      if (error) fallo("leer_empresa", error);
      if (!data) return null;
      return {
        id: data.id,
        nombre: data.nombre_comercial,
        sector: data.sector,
        marca: data.marca,
        sede: data.sede,
        descripcion: data.descripcion,
        estado: data.estado_verificacion,
        seguridad: data.estado_seguridad,
      };
    },

    async rfcs(empresaId) {
      const { data, error } = await cliente
        .from("organizacion_rfc")
        .select(
          "id, rfc, razon_social, cp_fiscal, tipo_persona, estado, constancia_path, actualizado_en",
        )
        .eq("organizacion_id", empresaId)
        .order("creado_en", { ascending: false })
        .limit(100);
      if (error) fallo("leer_rfc", error);
      return (data ?? []).map((r) => ({
        id: r.id,
        rfc: r.rfc,
        razonSocial: r.razon_social,
        cpFiscal: r.cp_fiscal,
        persona: r.tipo_persona,
        estado: r.estado,
        constanciaRuta: r.constancia_path,
        actualizadoEn: r.actualizado_en,
      }));
    },

    async sucursales(empresaId) {
      const { data, error } = await cliente
        .from("sucursales")
        .select("id, nombre_corto, domicilio, municipio, cp, estado_verificacion, actualizado_en")
        .eq("organizacion_id", empresaId)
        .eq("estado", "activa")
        .order("creado_en", { ascending: true })
        .limit(100);
      if (error) fallo("leer_sucursales", error);
      return (data ?? []).map((s) => ({
        id: s.id,
        nombre: s.nombre_corto,
        domicilio: s.domicilio,
        municipio: s.municipio,
        cp: s.cp,
        estado: s.estado_verificacion,
        actualizadoEn: s.actualizado_en,
      }));
    },

    async historial(empresaId) {
      const { data, error } = await cliente
        .from("verificaciones")
        .select("id, tipo, resultado, nota, creado_en, sucursal_id, rfc_id")
        .eq("organizacion_id", empresaId)
        .order("creado_en", { ascending: false })
        .order("id", { ascending: false })
        .limit(100);
      if (error) fallo("leer_historial", error);
      return (data ?? []).map((v) => ({
        id: v.id,
        tipo: v.tipo,
        resultado: v.resultado,
        nota: v.nota,
        fecha: v.creado_en,
        parteId: v.sucursal_id ?? v.rfc_id,
      }));
    },

    async responsables(empresaId) {
      const { data, error } = await cliente
        .from("miembros")
        .select("puesto, celular, perfiles(nombre)")
        .eq("organizacion_id", empresaId)
        .eq("rol", "dueno")
        .order("creado_en", { ascending: true })
        .limit(10);
      if (error) fallo("leer_responsables", error);
      return (data ?? []).map((m) => ({
        nombre: (m as unknown as { perfiles: { nombre: string } | null }).perfiles?.nombre ?? "",
        puesto: m.puesto,
        celular: m.celular,
      }));
    },

    async mismoNombre(empresaId, nombre) {
      const { data, error } = await cliente
        .from("organizaciones")
        .select("nombre_comercial, municipio")
        .ilike("nombre_comercial", literal(nombre.trim()))
        .neq("id", empresaId)
        .limit(5);
      if (error) fallo("buscar_nombre", error);
      return (data ?? []).map((e) => `${e.nombre_comercial} (${e.municipio})`);
    },

    async mismoRfc(empresaId, rfcs) {
      if (!rfcs.length) return [];
      const { data, error } = await cliente
        .from("organizacion_rfc")
        .select("organizaciones!organizacion_rfc_organizacion_id_fkey!inner(nombre_comercial)")
        .in("rfc", rfcs)
        .neq("organizacion_id", empresaId)
        .limit(5);
      if (error) fallo("buscar_rfc", error);
      return ((data ?? []) as unknown as ConEmpresa[]).map(
        (r) => r.organizaciones.nombre_comercial,
      );
    },

    async cerradasConRfc(rfcs) {
      if (!rfcs.length) return [];
      const { data, error } = await cliente
        .from("empresas_cerradas")
        .select("cerrada_en, historial")
        .overlaps("rfcs", rfcs)
        .order("cerrada_en", { ascending: false })
        .limit(5);
      if (error) fallo("buscar_cerradas", error);
      return (data ?? []).map((e) => ({ cerradaEn: e.cerrada_en, historial: e.historial }));
    },

    async lista69b() {
      const { data, error } = await cliente
        .from("lista_69b_estado")
        .select("corte, revisada_en")
        .maybeSingle();
      if (error) fallo("leer_estado_69b", error);
      return data && { corte: data.corte, revisadaEn: data.revisada_en };
    },

    async enLista69b(rfcs) {
      if (!rfcs.length) return [];
      const { data, error } = await cliente
        .from("lista_69b")
        .select("rfc, situacion")
        .in("rfc", rfcs);
      if (error) fallo("buscar_69b", error);
      return (data ?? []) as EnLista69b[];
    },

    async coincidencias69b(empresaId) {
      const { data, error } = await cliente.rpc("coincidencias_69b", {
        p_organizacion_id: empresaId ?? null,
      });
      if (error) fallo("coincidencias_69b", error);
      type Fila = EnLista69b & { organizacion_id: string; empresa: string };
      return ((data ?? []) as Fila[]).map((c) => ({
        empresaId: c.organizacion_id,
        empresa: c.empresa,
        rfc: c.rfc,
        situacion: c.situacion,
      }));
    },

    async anotarRevision69b(empresaId, nota) {
      const { error } = await cliente.rpc("anotar_verificacion", {
        p_organizacion_id: empresaId,
        p_tipo: "lista_69b",
        p_resultado: "aprobada",
        p_nota: nota,
      });
      if (error) fallo("anotar_69b", error);
    },

    async buscar(texto) {
      const [porNombre, porRfc] = await Promise.all([
        cliente
          .from("organizaciones")
          .select(COLUMNAS_EMPRESA)
          .ilike("nombre_comercial", `%${literal(texto)}%`)
          .order("nombre_comercial")
          .limit(20),
        cliente
          .from("organizacion_rfc")
          .select(`organizaciones!organizacion_rfc_organizacion_id_fkey!inner(${COLUMNAS_EMPRESA})`)
          .eq("rfc", texto.toUpperCase())
          .limit(5),
      ]);
      if (porNombre.error) fallo("buscar_por_nombre", porNombre.error);
      if (porRfc.error) fallo("buscar_por_rfc", porRfc.error);
      const filas = [
        ...((porRfc.data ?? []) as unknown as { organizaciones: FilaEmpresa }[]).map(
          (r) => r.organizaciones,
        ),
        ...((porNombre.data ?? []) as unknown as FilaEmpresa[]),
      ];
      return [...new Map(filas.map((e) => [e.id, comoEncontrada(e)])).values()];
    },

    async detenidas() {
      const { data, error } = await cliente
        .from("organizaciones")
        .select(COLUMNAS_EMPRESA)
        .neq("estado_seguridad", "normal")
        .order("actualizado_en", { ascending: false })
        .limit(50);
      if (error) fallo("leer_detenidas", error);
      return ((data ?? []) as unknown as FilaEmpresa[]).map(comoEncontrada);
    },

    async eventosSeguridad(empresaId) {
      const { data, error } = await cliente
        .from("seguridad_eventos")
        .select("id, a_estado, motivo, creado_en")
        .eq("organizacion_id", empresaId)
        .is("sucursal_id", null)
        .is("vacante_id", null)
        .order("id", { ascending: false })
        .limit(20);
      if (error) fallo("leer_seguridad", error);
      return (data ?? []).map((e) => ({
        id: e.id,
        estado: e.a_estado,
        motivo: e.motivo,
        fecha: e.creado_en,
      }));
    },

    async cambiarSeguridad(empresaId, estado, motivo) {
      const { error } = await cliente.rpc("cambiar_seguridad", {
        p_objeto: "organizacion",
        p_id: empresaId,
        p_estado: estado,
        p_motivo: motivo || null,
      });
      if (error) fallo("cambiar_seguridad", error);
    },

    async resolver(tipo, id, resultado, nota) {
      const { error } = await cliente.rpc("resolver_verificacion", {
        p_tipo: tipo,
        p_id: id,
        p_resultado: resultado,
        p_nota: nota || null,
      });
      if (error) fallo("resolver", error);
    },

    async anotarLlamada(empresaId, resultado, nota) {
      const { error } = await cliente.rpc("anotar_verificacion", {
        p_organizacion_id: empresaId,
        p_tipo: "llamada",
        p_resultado: resultado,
        p_nota: nota,
      });
      if (error) fallo("anotar_llamada", error);
    },

    async leer(bucket, ruta) {
      const { data, error } = await cliente.storage.from(bucket).download(ruta);
      if (error || !data) return null;
      return { bytes: await data.arrayBuffer(), tipoMime: data.type };
    },

    async quitar(bucket, empresaId, nombres) {
      if (!nombres.length) return;
      const { error } = await cliente.storage
        .from(bucket)
        .remove(nombres.map((n) => `${empresaId}/${n}`));
      if (error) fallo("borrar_documentos");
      const quedan = await archivos(bucket, empresaId);
      if (quedan.some((a) => nombres.includes(a.nombre))) fallo("borrar_documentos");
    },

    async constanciaBorrada(rfcId) {
      const { error } = await cliente.rpc("constancia_borrada", { p_rfc_id: rfcId });
      if (error) fallo("constancia_borrada", error);
    },

    async identificacionBorrada(empresaId) {
      const { error } = await cliente.rpc("identificacion_borrada", {
        p_organizacion_id: empresaId,
      });
      if (error) fallo("identificacion_borrada", error);
    },

    async documentoAbierto(empresaId, documento) {
      const { error } = await cliente.rpc("documento_abierto", {
        p_organizacion_id: empresaId,
        p_documento: documento,
      });
      if (error) fallo("documento_abierto", error);
    },

    async resueltasConIdentificacion() {
      const encontradas: { id: string; nombre: string }[] = [];
      for (let desde = 0; ; desde += POR_TANDA) {
        const { data, error } = await cliente.storage
          .from("identificaciones")
          .list("", { limit: POR_TANDA, offset: desde });
        if (error) fallo("listar_identificaciones");
        const carpetas = (data ?? []).map((c) => c.name);
        if (carpetas.length) {
          const empresas = await cliente
            .from("organizaciones")
            .select("id, nombre_comercial")
            .in("id", carpetas)
            .in("estado_verificacion", ["verificada", "rechazada"]);
          if (empresas.error) fallo("identificaciones_resueltas", empresas.error);
          for (const e of empresas.data ?? []) {
            encontradas.push({ id: e.id, nombre: e.nombre_comercial });
          }
        }
        if (carpetas.length < POR_TANDA) return encontradas;
      }
    },

    async resueltasConConstancia() {
      const { data, error } = await cliente
        .from("organizacion_rfc")
        .select(
          "organizacion_id, organizaciones!organizacion_rfc_organizacion_id_fkey!inner(nombre_comercial)",
        )
        .eq("tipo_persona", "fisica")
        .neq("estado", "pendiente")
        .not("constancia_path", "is", null)
        .limit(MAXIMO_EN_COLA);
      if (error) fallo("constancias_por_borrar", error);
      return (data ?? []).map((r) => ({
        id: r.organizacion_id,
        nombre: (r as unknown as ConEmpresa).organizaciones.nombre_comercial,
      }));
    },
  };
}
