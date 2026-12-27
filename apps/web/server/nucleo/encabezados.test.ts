import { describe, expect, it } from "vitest";
import {
  conEncabezadosDeSeguridad,
  generarNonce,
  PERMISOS_POR_DEFECTO,
  politicaDeContenido,
} from "./encabezados";

const html = () =>
  new Response("<p>hola</p>", { headers: { "Content-Type": "text/html; charset=utf-8" } });

describe("generarNonce", () => {
  it("da 128 bits distintos cada vez", () => {
    const a = generarNonce();
    expect(atob(a)).toHaveLength(16);
    expect(generarNonce()).not.toBe(a);
  });
});

describe("politicaDeContenido", () => {
  const csp = politicaDeContenido("abc", "produccion");

  it("solo deja correr scripts con el nonce", () => {
    expect(csp).toContain("script-src 'nonce-abc' 'strict-dynamic'");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-eval'/);
  });

  it("cierra lo que no usamos", () => {
    for (const regla of [
      "object-src 'none'",
      "base-uri 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",
    ]) {
      expect(csp).toContain(regla);
    }
  });

  it("el navegador no habla con Supabase: solo con el Worker y, para subir su video, con Stream", () => {
    expect(csp).toContain("connect-src 'self' https://upload.videodelivery.net;");
    expect(csp).not.toContain("supabase");
  });

  it("solo Turnstile y el reproductor de Stream pueden ir en un iframe", () => {
    expect(csp).toContain(
      "frame-src https://challenges.cloudflare.com https://*.cloudflarestream.com;",
    );
  });

  it("deja ver el video recién grabado, y ninguno de otro sitio", () => {
    expect(csp).toContain("media-src 'self' blob:;");
  });

  it("en local permite el WebSocket de Vite y no fuerza HTTPS", () => {
    const local = politicaDeContenido("abc", "local");
    expect(local).toContain("ws://localhost:*");
    expect(local).not.toContain("upgrade-insecure-requests");
    expect(csp).toContain("upgrade-insecure-requests");
  });
});

describe("conEncabezadosDeSeguridad", () => {
  it("pone CSP, HSTS y los demás en una página", () => {
    const h = conEncabezadosDeSeguridad(html(), { nonce: "n1", ambiente: "staging" }).headers;
    expect(h.get("Content-Security-Policy")).toContain("'nonce-n1'");
    expect(h.get("Strict-Transport-Security")).toBe("max-age=63072000; includeSubDomains");
    expect(h.get("X-Content-Type-Options")).toBe("nosniff");
    expect(h.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(h.get("X-Frame-Options")).toBe("DENY");
    expect(h.get("Permissions-Policy")).toBe(PERMISOS_POR_DEFECTO);
    expect(h.get("Cache-Control")).toBe("private, no-store");
  });

  it("apaga cámara y micrófono por defecto", () => {
    expect(PERMISOS_POR_DEFECTO).toContain("camera=()");
    expect(PERMISOS_POR_DEFECTO).toContain("microphone=()");
  });

  it("respeta lo que pide la ruta (cámara en grabación, caché en páginas públicas)", () => {
    const propia = new Response("x", {
      headers: {
        "Content-Type": "text/html",
        "Permissions-Policy": "camera=(self), microphone=(self)",
        "Cache-Control": "public, max-age=300",
      },
    });
    const h = conEncabezadosDeSeguridad(propia, { nonce: "n", ambiente: "produccion" }).headers;
    expect(h.get("Permissions-Policy")).toBe("camera=(self), microphone=(self)");
    expect(h.get("Cache-Control")).toBe("public, max-age=300");
  });

  it("sin HSTS en local", () => {
    const h = conEncabezadosDeSeguridad(html(), { nonce: "n", ambiente: "local" }).headers;
    expect(h.has("Strict-Transport-Security")).toBe(false);
  });

  it("sin CSP en respuestas que no son HTML, pero con lo demás", () => {
    const json = Response.json({ ok: true });
    const h = conEncabezadosDeSeguridad(json, { nonce: "n", ambiente: "produccion" }).headers;
    expect(h.has("Content-Security-Policy")).toBe(false);
    expect(h.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("funciona con redirecciones (encabezados inmutables) y conserva estado y cookies", () => {
    const redireccion = Response.redirect("https://app.inarimex.test/entrar", 302);
    const r = conEncabezadosDeSeguridad(redireccion, { nonce: "n", ambiente: "produccion" });
    expect(r.status).toBe(302);
    expect(r.headers.get("Location")).toBe("https://app.inarimex.test/entrar");
    expect(r.headers.get("X-Frame-Options")).toBe("DENY");
  });
});
