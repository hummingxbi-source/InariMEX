/**
 * ¿Esta contraseña ya apareció en un robo de datos? (RNF-32, D-178). Se le pregunta a Have I Been
 * Pwned con las primeras 5 letras de su huella; contesta con cientos de huellas que empiezan igual y se
 * busca aquí. Nunca sale la contraseña, su huella completa ni de quién es.
 *
 * Si no contesta, se acepta: es una ayuda, y sin ella siguen el largo mínimo y el límite de intentos.
 */
const URL_HUELLAS = "https://api.pwnedpasswords.com/range/";
const ESPERA_MAXIMA = 2_000;

export async function estaFiltrada(contrasena: string): Promise<boolean> {
  const bytes = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(contrasena));
  const huella = [...new Uint8Array(bytes)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  try {
    const respuesta = await fetch(URL_HUELLAS + huella.slice(0, 5), {
      // Rellena la respuesta: así su tamaño no da pistas. Los renglones de relleno dicen 0 veces.
      headers: { "Add-Padding": "true", "User-Agent": "revision-de-contrasenas" },
      signal: AbortSignal.timeout(ESPERA_MAXIMA),
    });
    if (!respuesta.ok) throw new Error(`contesta ${respuesta.status}`);
    const renglon = (await respuesta.text())
      .split(/\r?\n/)
      .find((r) => r.startsWith(`${huella.slice(5)}:`));
    return Number(renglon?.split(":")[1] ?? 0) > 0;
  } catch (error) {
    console.warn("contrasenas_sin_revisar", { error: error instanceof Error ? error.name : "" });
    return false;
  }
}
