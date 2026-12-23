import type { RolEquipo } from "@inarimex/esquemas";
import { describe, expect, it } from "vitest";
import { EntradaInvalida, NoEncontrado, Prohibido } from "../../../nucleo";
import { CambioDeEquipoRechazado, type RepositorioEquipo } from "../repositorios/equipo";
import type { PersonaDeEquipo, Sucursal } from "../tipos";
import { empresaDe, LAURA, MARIO, repoEmpresaFalso } from "./apoyo-pruebas";
import { crearServicioEquipo } from "./equipo";

const sucursal = (id: string): Sucursal => ({
  id,
  nombreCorto: id,
  domicilio: "Calle Ficticia 1",
  municipio: "Toluca",
  cp: "50000",
  latitud: null,
  longitud: null,
  estadoVerificacion: "verificada",
});
const persona = (id: string, rol: RolEquipo): PersonaDeEquipo => ({
  id,
  nombre: id,
  correo: `${id}@prueba.test`,
  rol,
  puesto: null,
  sucursales: [],
  soyYo: false,
});

function montar(rol: RolEquipo | null, sucursales = ["neza", "metepec"], pista?: string) {
  const llamadas: string[] = [];
  const anotar = (texto: string) => {
    if (pista) throw new CambioDeEquipoRechazado(pista);
    llamadas.push(texto);
  };
  const repo: RepositorioEquipo = {
    personas: async () => [persona("nora", "encargado"), persona("raul", "reclutador")],
    invitaciones: async () => [],
    solicitudes: async () => [{ id: "s1", nombre: "Iris", correo: "iris@prueba.test" }],
    invitar: async (c, r, s) => anotar(`invitar:${c}:${r}:${s.join("+") || "ninguna"}`),
    cancelarInvitacion: async (id) => anotar(`cancelar:${id}`),
    asignar: async (id, r, s) => anotar(`asignar:${id}:${r}:${s.join("+")}`),
    quitar: async (id) => anotar(`quitar:${id}`),
    resolverSolicitud: async (id, d) =>
      anotar(`resolver:${id}:${d ? `${d.rol}:${d.sucursales.join("+") || "ninguna"}` : "no"}`),
    misInvitaciones: async () => [],
    aceptarInvitacion: async (id) => anotar(`aceptar:${id}`),
    miSolicitud: async () => null,
    async pedirAcceso(rfc) {
      anotar(`pedir:${rfc}`);
      return "Hospital";
    },
    async descartarYPedirAcceso(rfc) {
      if (rfc === "CON-DOCUMENTOS" && !llamadas.some((l) => l.startsWith("quitar doc"))) {
        throw new CambioDeEquipoRechazado("registro_en_uso");
      }
      anotar(`descartar y pedir:${rfc}`);
      return "Hospital";
    },
  };
  const documentos = {
    listar: async () => [{ nombre: "d", bytes: 1, tipo: "application/pdf" }],
    async quitar(bucket: string) {
      llamadas.push(`quitar documentos:${bucket}`);
    },
  };
  const servicio = crearServicioEquipo({
    documentos,
    empresas: repoEmpresaFalso({ [LAURA]: rol ? { ...empresaDe(), rol } : null }).repo,
    sucursales: { sucursales: async () => sucursales.map(sucursal) },
    repo,
  });
  return { servicio, llamadas };
}

async function camposDe(promesa: Promise<unknown>) {
  const error = await promesa.then(
    () => null,
    (e) => e,
  );
  expect(error).toBeInstanceOf(EntradaInvalida);
  return (error as EntradaInvalida).campos;
}

const INVITADA = { correo: "eva@prueba.test", rol: "encargado", sucursales: ["neza"] } as const;
const invitar = (cambios: object = {}) => ({ ...INVITADA, sucursales: ["neza"], ...cambios });

describe("quién maneja el equipo (RF-104)", () => {
  it("el reclutador no ve ni cambia nada", async () => {
    const { servicio, llamadas } = montar("reclutador");
    await expect(servicio.ver(LAURA)).rejects.toBeInstanceOf(Prohibido);
    await expect(servicio.invitar(LAURA, invitar())).rejects.toBeInstanceOf(Prohibido);
    await expect(servicio.quitar(LAURA, "raul")).rejects.toBeInstanceOf(Prohibido);
    expect(llamadas).toEqual([]);
  });

  it("el encargado solo invita reclutadores y no ve solicitudes ni cambia roles", async () => {
    const { servicio, llamadas } = montar("encargado");
    expect((await servicio.ver(LAURA)).solicitudes).toEqual([]);
    expect(await servicio.solicitudesPendientes({ ...empresaDe(), rol: "encargado" })).toBe(0);
    expect(await camposDe(servicio.invitar(LAURA, invitar()))).toHaveProperty("rol");
    await servicio.invitar(LAURA, invitar({ rol: "reclutador" }));
    await expect(
      servicio.asignar(LAURA, "raul", { rol: "dueno", sucursales: [] }),
    ).rejects.toBeInstanceOf(Prohibido);
    await expect(servicio.resolverSolicitud(LAURA, "s1", null)).rejects.toBeInstanceOf(Prohibido);
    await expect(servicio.persona(LAURA, "nora")).rejects.toBeInstanceOf(NoEncontrado);
    expect((await servicio.persona(LAURA, "raul")).persona.id).toBe("raul");
    expect(llamadas).toEqual(["invitar:eva@prueba.test:reclutador:neza"]);
  });

  it("invita y acepta en varias sucursales a la vez (D-081)", async () => {
    const { servicio, llamadas } = montar("dueno");
    await servicio.invitar(LAURA, invitar({ rol: "reclutador", sucursales: ["neza", "metepec"] }));
    await servicio.resolverSolicitud(LAURA, "s1", {
      rol: "reclutador",
      sucursales: ["neza", "metepec"],
    });
    expect(llamadas).toEqual([
      "invitar:eva@prueba.test:reclutador:neza+metepec",
      "resolver:s1:reclutador:neza+metepec",
    ]);
  });

  it("el dueño invita, asigna varias sucursales, acepta y rechaza", async () => {
    const { servicio, llamadas } = montar("dueno");
    await servicio.invitar(LAURA, invitar({ rol: "dueno", sucursales: [] }));
    await servicio.asignar(LAURA, "raul", { rol: "encargado", sucursales: ["neza", "metepec"] });
    await servicio.resolverSolicitud(LAURA, "s1", { rol: "reclutador", sucursales: ["metepec"] });
    await servicio.resolverSolicitud(LAURA, "s1", null);
    expect(llamadas).toEqual([
      "invitar:eva@prueba.test:dueno:ninguna",
      "asignar:raul:encargado:neza+metepec",
      "resolver:s1:reclutador:metepec",
      "resolver:s1:no",
    ]);
  });
});

describe("sucursales y avisos", () => {
  it("con varias pide elegir una de las suyas; con una sola no pregunta", async () => {
    const varias = montar("dueno").servicio;
    expect(await camposDe(varias.invitar(LAURA, invitar({ sucursales: [] })))).toHaveProperty(
      "sucursales",
    );
    expect(
      await camposDe(varias.invitar(LAURA, invitar({ sucursales: ["ajena"] }))),
    ).toHaveProperty("sucursales");
    const una = montar("dueno", ["unica"]);
    await una.servicio.invitar(LAURA, invitar({ sucursales: [] }));
    expect(una.llamadas).toEqual(["invitar:eva@prueba.test:encargado:unica"]);
  });

  it("no invita a quien ya está", async () => {
    const { servicio } = montar("dueno");
    expect(
      await camposDe(servicio.invitar(LAURA, invitar({ correo: "nora@prueba.test" }))),
    ).toHaveProperty("correo");
  });

  it("explica por qué la base no hizo el cambio", async () => {
    const ultimo = montar("dueno", undefined, "ultimo_dueno").servicio;
    expect((await camposDe(ultimo.quitar(LAURA, "nora"))).formulario).toMatch(/al menos un dueño/);
    const sinEmpresa = montar(null, undefined, "empresa_no_encontrada").servicio;
    expect((await camposDe(sinEmpresa.pedirAcceso(MARIO, "X"))).rfc).toMatch(/RFC/);
  });

  it("pedir acceso con un registro a medias lo cambia en una sola operación", async () => {
    const nueva = montar(null);
    await nueva.servicio.pedirAcceso(LAURA, "RFC");
    expect(nueva.llamadas).toEqual(["pedir:RFC"]);
    const aMedias = montar("dueno");
    await aMedias.servicio.pedirAcceso(LAURA, "RFC");
    expect(aMedias.llamadas).toEqual(["descartar y pedir:RFC"]);
  });

  it("solo quita los documentos subidos cuando el RFC sí existe", async () => {
    const con = montar("dueno");
    await con.servicio.pedirAcceso(LAURA, "CON-DOCUMENTOS");
    expect(con.llamadas).toEqual([
      "quitar documentos:constancias-fiscales",
      "quitar documentos:identificaciones",
      "descartar y pedir:CON-DOCUMENTOS",
    ]);
    const malo = montar("dueno", undefined, "empresa_no_encontrada");
    expect(await camposDe(malo.servicio.pedirAcceso(LAURA, "X"))).toHaveProperty("rfc");
    expect(malo.llamadas).toEqual([]);
  });
});
