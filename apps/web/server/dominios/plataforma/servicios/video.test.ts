import { describe, expect, it, vi } from "vitest";
import type { Sesion } from "../../../nucleo";
import { ID_ANA, ID_BETO } from "../../../nucleo/pruebas/apoyo";
import type { EstadoDeVideo } from "../../../nucleo/video-tipos";
import type { PuedeGrabar } from "../repositorios/video";
import { borrarVideosVencidos, crearServicioVideo } from "./video";

const UID = "c".repeat(32);

function preparar({
  puede = "si",
  estado = "listo",
  suyo = true,
  visible = UID,
  conStream = true,
}: {
  puede?: PuedeGrabar;
  estado?: EstadoDeVideo;
  suyo?: boolean;
  visible?: string | null;
  conStream?: boolean;
} = {}) {
  const repo = {
    puedeGrabar: vi.fn(async () => puede),
    dePostulacion: vi.fn(async () => visible),
    anotar: vi.fn(async () => {}),
    confirmar: vi.fn(async () => suyo),
  };
  const videos = {
    crearSubida: vi.fn(async () => ({ uid: UID, url: "https://subir.test/1" })),
    estado: vi.fn(async () => estado),
    enlace: vi.fn(async () => ({ tipo: "marco" as const, url: "https://ver.test/llave" })),
    borrar: vi.fn(async () => {}),
  };
  const limitar = vi.fn(async () => {});
  const sesion = { usuarioId: ID_ANA, rol: "candidato" } as Sesion;
  const servicio = crearServicioVideo({
    sesion,
    repo,
    videos: conStream ? videos : null,
    limitar,
  });
  return { servicio, repo, videos, limitar };
}

describe("pedir a dónde subir", () => {
  it("anota de quién es antes de dar la dirección", async () => {
    const { servicio, repo, videos, limitar } = preparar();
    expect(await servicio.pedirSubida(ID_BETO)).toEqual({
      tipo: "sube",
      uid: UID,
      url: "https://subir.test/1",
    });
    expect(videos.crearSubida).toHaveBeenCalledWith(ID_ANA);
    expect(repo.anotar).toHaveBeenCalledWith(UID, ID_BETO);
    expect(limitar).toHaveBeenCalledWith(ID_ANA);
  });

  it("si no puede, no aparta espacio en Stream", async () => {
    const { servicio, videos } = preparar({ puede: "demasiados" });
    expect(await servicio.pedirSubida(ID_BETO)).toEqual({ tipo: "demasiados" });
    expect(videos.crearSubida).not.toHaveBeenCalled();
  });

  it("sin Stream lo dice claro", async () => {
    const { servicio } = preparar({ conStream: false });
    await expect(servicio.pedirSubida(ID_BETO)).rejects.toMatchObject({ estado: 503 });
  });
});

describe("confirmar", () => {
  it("vale lo que dice Stream, no el navegador", async () => {
    const { servicio, repo } = preparar({ estado: "falta" });
    expect(await servicio.confirmar(UID)).toBe("falta");
    expect(repo.confirmar).not.toHaveBeenCalled();
  });

  it("el de otra persona contesta igual que uno que no llegó", async () => {
    expect(await preparar({ suyo: false }).servicio.confirmar(UID)).toBe("falta");
    expect(await preparar().servicio.confirmar(UID)).toBe("listo");
  });
});

describe("ver", () => {
  it("solo pide el enlace si la base dice que puede verlo", async () => {
    const no = preparar({ visible: null });
    expect(await no.servicio.ver(ID_BETO)).toBeNull();
    expect(no.videos.enlace).not.toHaveBeenCalled();
    expect(await preparar().servicio.ver(ID_BETO)).toMatchObject({ tipo: "marco" });
  });
});

describe("borrar los vencidos", () => {
  function vencidos(cuantos: number, fallan: string[] = []) {
    let quedan = Array.from({ length: cuantos }, (_, i) => String(i));
    const repo = {
      porBorrar: vi.fn(async () => quedan.slice(0, 7)),
      borrados: vi.fn(async (uids: string[]) => {
        quedan = quedan.filter((u) => !uids.includes(u));
        return uids.length;
      }),
    };
    const borrar = vi.fn(async (uid: string) => {
      if (fallan.includes(uid)) throw new Error("stream");
    });
    const { videos } = preparar();
    return { repo, borrar, videos: { ...videos, borrar }, quedan: () => quedan };
  }

  it("por tandas, hasta terminar", async () => {
    const { repo, videos, quedan } = vencidos(16);
    expect(await borrarVideosVencidos(repo, videos)).toEqual({ videos: 16, completa: true });
    expect(quedan()).toEqual([]);
  });

  it("el que Stream no borró se queda anotado para mañana", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { repo, videos, quedan } = vencidos(3, ["1"]);
    expect(await borrarVideosVencidos(repo, videos)).toEqual({ videos: 2, completa: false });
    expect(quedan()).toEqual(["1"]);
    error.mockRestore();
  });

  it("sin Stream no marca nada como borrado", async () => {
    const { repo } = vencidos(3);
    expect(await borrarVideosVencidos(repo, null)).toEqual({ videos: 0, completa: false });
    expect(repo.borrados).not.toHaveBeenCalled();
    expect(await borrarVideosVencidos(vencidos(0).repo, null)).toMatchObject({ completa: true });
  });
});
