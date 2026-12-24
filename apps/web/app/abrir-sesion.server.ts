import { repositorioDeDispositivos } from "../server/dominios/plataforma";
import {
  cookieDeSesion,
  dispositivoDe,
  leerEntorno,
  nombreDeDispositivo,
  type Sesion,
} from "../server/nucleo";

/**
 * Encabezados para abrir una sesión: su cookie y la que reconoce este navegador. Si nunca había
 * entrado desde aquí, la base le avisa a la persona (NT-20, D-123). Úsala siempre que se entregue
 * una sesión nueva, en vez de `cookieDeSesion`.
 */
export async function abrirSesion(
  request: Request,
  sesion: Sesion,
  env: object,
  registrar = (huella: string, nombre: string) =>
    repositorioDeDispositivos(sesion, env).registrar(huella, nombre),
): Promise<Headers> {
  const { huella, setCookie } = await dispositivoDe(request);
  try {
    await registrar(huella, nombreDeDispositivo(request.headers.get("User-Agent")));
  } catch (error) {
    // Que falle el aviso no debe dejar a nadie afuera.
    console.error("dispositivo_sin_registrar", error);
  }
  const encabezados = new Headers({
    "Set-Cookie": await cookieDeSesion(sesion, leerEntorno(env).SESION_SECRETO),
  });
  encabezados.append("Set-Cookie", setCookie);
  return encabezados;
}
