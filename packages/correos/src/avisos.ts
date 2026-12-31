import { z } from "zod";
import type { Evento } from "./calendario";

/** Lo que dice un correo. El HTML y el texto plano salen de aquí, así nunca dicen cosas distintas. */
export type Contenido = {
  asunto: string;
  titulo: string;
  parrafos: string[];
  /** Un renglón por cosa (por ejemplo, cada vacante). */
  lista?: string[];
  /** Texto que escribió una persona (por ejemplo, el motivo). Va aparte para que se note. */
  cita?: { etiqueta: string; texto: string };
  boton: { texto: string; ruta: string };
  /** Se adjunta como archivo de calendario. */
  evento?: Omit<Evento, "enlace">;
  /** Por qué le llegó. */
  pie: string;
};

const nombre = z.string().trim().min(1);
const PIE_CUENTA = "Te escribimos porque administras la cuenta de esta empresa en InariMex.";

const verificacion = z
  .object({
    empresa: nombre,
    que: z.enum(["empresa", "sucursal", "rfc"]),
    sucursal: nombre.nullable(),
    resultado: z.enum(["aprobada", "correccion_pedida", "rechazada"]),
    motivo: nombre.nullable(),
  })
  .transform((d): Contenido => {
    const cosa = {
      empresa: d.empresa,
      sucursal: d.sucursal ? `la sucursal ${d.sucursal}` : "tu sucursal",
      rfc: "tu nuevo RFC",
    }[d.que];
    const cita = d.motivo ? { etiqueta: "Motivo", texto: d.motivo } : undefined;
    if (d.resultado === "aprobada") {
      return {
        asunto: `Aprobamos ${cosa}`,
        titulo: "¡Listo! Ya quedó aprobado",
        parrafos: [
          `Revisamos los datos y aprobamos ${cosa}.`,
          d.que === "empresa"
            ? "Entra a tu cuenta para seguir con tus vacantes."
            : "Ya aparece aprobado en tu cuenta.",
        ],
        boton: { texto: "Entrar a mi cuenta", ruta: "/empresa" },
        pie: PIE_CUENTA,
      };
    }
    if (d.resultado === "correccion_pedida") {
      return {
        asunto: `Falta un dato para aprobar ${cosa}`,
        titulo: "Falta corregir un dato",
        parrafos: [`Revisamos ${cosa} y necesitamos que corrijas algo para poder aprobarla.`],
        cita,
        boton: { texto: "Corregir mis datos", ruta: "/empresa/verificacion" },
        pie: PIE_CUENTA,
      };
    }
    return {
      asunto: `No pudimos aprobar ${cosa}`,
      titulo: "No pudimos aprobar la solicitud",
      parrafos: [`Revisamos ${cosa} y por ahora no podemos aprobar la solicitud.`],
      cita,
      boton: { texto: "Ver los detalles", ruta: "/empresa/verificacion" },
      pie: PIE_CUENTA,
    };
  });

const ROLES = {
  dueno: "dueño de la cuenta",
  encargado: "encargado de sucursal",
  reclutador: "reclutador",
};

/** "Neza, Metepec y Toluca". */
const ENUMERAR = new Intl.ListFormat("es-MX", { type: "conjunction" });

const invitacion = z
  .object({
    empresa: nombre,
    sucursal: nombre.nullable(),
    // Falta en los correos que se encolaron antes de D-110. Nulo: es dueño y ve todas.
    sucursales: z.array(nombre).nullish(),
    rol: z.enum(["dueno", "encargado", "reclutador"]),
  })
  .transform((d): Contenido => {
    const donde = d.sucursales?.length ? ENUMERAR.format(d.sucursales) : d.sucursal;
    return {
      asunto: `${d.empresa} te invita a su equipo en InariMex`,
      titulo: `Te invitaron al equipo de ${d.empresa}`,
      parrafos: [
        `Te invitaron con el rol de ${ROLES[d.rol]}${donde ? ` en ${donde}` : ""}.`,
        'Crea tu cuenta con este mismo correo y elige "Busco personal": ahí verás la invitación. Si ya tienes cuenta, solo entra. Vence en 7 días.',
      ],
      boton: { texto: "Ver la invitación", ruta: "/registro" },
      pie: "Si no conoces a esta empresa, ignora este correo: no pasa nada si no aceptas.",
    };
  });

const acceso = z.object({ empresa: nombre, persona: nombre, recordatorio: z.boolean() }).transform(
  (d): Contenido => ({
    asunto: d.recordatorio
      ? `${d.persona} sigue esperando tu respuesta`
      : `${d.persona} pide entrar a ${d.empresa}`,
    titulo: d.recordatorio ? "Tienes una solicitud sin responder" : "Alguien pide acceso",
    parrafos: [
      `${d.persona} pidió entrar al equipo de ${d.empresa} en InariMex.`,
      "Acéptalo solo si sabes quién es. Mientras no respondas, no puede ver nada de tu empresa.",
    ],
    boton: { texto: "Revisar la solicitud", ruta: "/empresa/equipo" },
    pie: PIE_CUENTA,
  }),
);

const RENGLONES = 10;

/** Los primeros renglones y cuántos faltan, para que el correo no crezca sin fin. */
function enLista<T>(cosas: T[], renglon: (cosa: T) => string): string[] {
  const sobran = cosas.length - RENGLONES;
  const primeros = cosas.slice(0, RENGLONES).map(renglon);
  return sobran > 0 ? [...primeros, `Y ${sobran} más`] : primeros;
}

/** Con una sola vacante, el botón lleva directo a ella. */
const botonDeVacantes = (vacantes: { id: string }[]) =>
  vacantes.length === 1 && vacantes[0]
    ? { texto: "Ver mi vacante", ruta: `/empresa/vacantes/${vacantes[0].id}` }
    : { texto: "Ver mis vacantes", ruta: "/empresa" };

const enDias = (dias: number) =>
  dias === 0 ? "vence hoy" : dias === 1 ? "vence mañana" : `vence en ${dias} días`;

const PIE_VACANTES = "Te escribimos porque manejas estas vacantes en InariMex.";

const porVencer = z
  .object({
    vacantes: z
      .array(z.object({ id: z.uuid(), titulo: nombre, dias: z.number().int().min(0) }))
      .min(1),
  })
  .transform(({ vacantes }): Contenido => {
    const [unica] = vacantes;
    const una = vacantes.length === 1 && unica;
    return {
      asunto: una
        ? `Tu vacante ${una.titulo} ${enDias(una.dias)}`
        : `${vacantes.length} vacantes están por vencer`,
      titulo: una ? `Tu vacante ${enDias(una.dias)}` : "Tienes vacantes por vencer",
      parrafos: [
        "Al vencer, los candidatos dejan de verla y ya no recibe postulaciones. Las que ya llegaron siguen en tu cuenta.",
      ],
      lista: enLista(vacantes, (v) => `${v.titulo}: ${enDias(v.dias)}`),
      boton: botonDeVacantes(vacantes),
      pie: PIE_VACANTES,
    };
  });

const postulaciones = (n: number) =>
  n === 1 ? "1 postulación sin abrir" : `${n} postulaciones sin abrir`;

const sinAtender = z
  .object({
    vacantes: z
      .array(
        z.object({
          id: z.uuid(),
          titulo: nombre,
          sin_abrir: z.number().int().positive(),
          pausada: z.boolean(),
        }),
      )
      .min(1),
  })
  .transform(({ vacantes }): Contenido => {
    const pausadas = vacantes.filter((v) => v.pausada).length;
    const hayPausadas = pausadas > 0;
    return {
      asunto: hayPausadas
        ? pausadas === 1
          ? "Pausamos una vacante sin atender"
          : `Pausamos ${pausadas} vacantes sin atender`
        : "Hay personas esperando tu respuesta",
      titulo: hayPausadas ? "Pausamos vacantes con personas esperando" : "Hay personas esperando",
      parrafos: [
        ...(hayPausadas
          ? [
              "Las pausadas ya no reciben postulaciones. Entra a la vacante y reactívala cuando quieras; el resto de tu cuenta sigue igual.",
            ]
          : [
              "Abre al menos una para que la vacante siga activa. Si nadie las revisa, podemos pausarla.",
            ]),
      ],
      lista: enLista(
        vacantes,
        (v) => `${v.titulo}: ${postulaciones(v.sin_abrir)}${v.pausada ? " (pausada)" : ""}`,
      ),
      boton: botonDeVacantes(vacantes),
      pie: PIE_VACANTES,
    };
  });

const PIE_CANDIDATO = "Te escribimos porque te postulaste en InariMex.";
const postulacion = { id: z.uuid(), titulo: nombre, empresa: nombre };
const botonDePostulacion = (id: string) => ({
  texto: "Ver mi postulación",
  ruta: `/candidato/postulaciones/${id}`,
});

const enviada = z.object({ ...postulacion, municipio: nombre }).transform(
  (d): Contenido => ({
    asunto: `Tu postulación a ${d.titulo} ya se envió`,
    titulo: "¡Listo! Ya te postulaste",
    parrafos: [
      `${d.empresa} ya recibió tu CV.`,
      "Entra a tu postulación cuando quieras para ver cómo va.",
    ],
    lista: [`Puesto: ${d.titulo}`, `Empresa: ${d.empresa}`, `Dónde: ${d.municipio}`],
    boton: botonDePostulacion(d.id),
    pie: PIE_CANDIDATO,
  }),
);

const movida = z
  .object({ ...postulacion, estado: z.enum(["vista", "entrevista", "descartado"]) })
  .transform((d): Contenido => {
    const { asunto, titulo, parrafos } = {
      vista: {
        asunto: `${d.empresa} ya vio tu postulación`,
        titulo: "Ya vieron tu postulación",
        parrafos: [
          `${d.empresa} abrió tu postulación para ${d.titulo}.`,
          "Por ahora no tienes que hacer nada.",
        ],
      },
      entrevista: {
        asunto: `${d.empresa} quiere entrevistarte`,
        titulo: "¡Quieren entrevistarte!",
        parrafos: [
          `${d.empresa} te pasó a entrevista para ${d.titulo}.`,
          "Entra a tu postulación para ver si te dejaron un mensaje.",
        ],
      },
      descartado: {
        asunto: `Novedades de tu postulación a ${d.titulo}`,
        titulo: "Esta vez siguieron con otros perfiles",
        parrafos: [
          `${d.empresa} siguió con otras personas para ${d.titulo}. Gracias por postularte.`,
          "Tu CV sigue listo para las demás vacantes.",
        ],
      },
    }[d.estado];
    return { asunto, titulo, parrafos, boton: botonDePostulacion(d.id), pie: PIE_CANDIDATO };
  });

const personas = (n: number) => (n === 1 ? "1 persona nueva" : `${n} personas nuevas`);

const postulantes = z
  .object({
    vacantes: z
      .array(z.object({ id: z.uuid(), titulo: nombre, nuevos: z.number().int().positive() }))
      .min(1),
  })
  .transform(({ vacantes }): Contenido => {
    const total = vacantes.reduce((suma, v) => suma + v.nuevos, 0);
    const unica = vacantes.length === 1 && vacantes[0];
    return {
      asunto: `${personas(total)} ${unica ? `en ${unica.titulo}` : "en tus vacantes"}`,
      titulo: total === 1 ? "Alguien se postuló" : `Se postularon ${total} personas`,
      parrafos: ["Si las revisas pronto, es más fácil que sigan disponibles."],
      lista: enLista(vacantes, (v) => `${v.titulo}: ${personas(v.nuevos)}`),
      boton: {
        texto: "Ver postulantes",
        ruta: unica ? `/empresa/vacantes/${unica.id}/postulantes` : "/empresa",
      },
      pie: PIE_VACANTES,
    };
  });

const seguridad = z
  .object({
    empresa: nombre,
    que: z.enum(["empresa", "sucursal", "vacante"]),
    nombre: nombre.nullable(),
    estado: z.enum(["normal", "pausada", "suspendida"]),
    motivo: nombre.nullable(),
  })
  .transform((d): Contenido => {
    const cosa = {
      empresa: `la cuenta de ${d.empresa}`,
      sucursal: d.nombre ? `la sucursal ${d.nombre}` : "una de tus sucursales",
      vacante: d.nombre ? `la vacante ${d.nombre}` : "una de tus vacantes",
    }[d.que];
    const cita = d.motivo ? { etiqueta: "Motivo", texto: d.motivo } : undefined;
    const comun = {
      cita,
      boton: { texto: "Entrar a mi cuenta", ruta: "/empresa" },
      pie: PIE_CUENTA,
    };
    if (d.estado === "normal") {
      return {
        ...comun,
        asunto: `Reactivamos ${cosa}`,
        titulo: "Todo vuelve a funcionar",
        parrafos: [
          `Ya reactivamos ${cosa}.`,
          "Las vacantes publicadas recuperan los días que estuvieron ocultas.",
        ],
      };
    }
    const suspendida = d.estado === "suspendida";
    return {
      ...comun,
      asunto: `${suspendida ? "Suspendimos" : "Pausamos"} ${cosa}`,
      titulo: suspendida ? "Suspendimos tu acceso" : "Hicimos una pausa para revisar",
      parrafos: [
        `${suspendida ? "Suspendimos" : "Pausamos"} ${cosa}.`,
        d.que === "vacante"
          ? "Los candidatos no la ven y no recibe postulaciones. Lo demás sigue igual."
          : "Mientras tanto, sus vacantes no se ven, no llegan postulaciones y no puedes abrir los datos de tus postulantes.",
      ],
    };
  });

const revision = z
  .object({
    que: z.enum(["vacante", "cambio_vacante", "cambio_sucursal"]),
    id: z.uuid(),
    nombre: nombre.nullable(),
    aprobada: z.boolean(),
    motivo: nombre.nullable(),
  })
  .transform((d): Contenido => {
    const deSucursal = d.que === "cambio_sucursal";
    const cosa = deSucursal
      ? d.nombre
        ? `la sucursal ${d.nombre}`
        : "una de tus sucursales"
      : (d.nombre ?? "tu vacante");
    const comun = {
      ...(d.motivo ? { cita: { etiqueta: "Motivo", texto: d.motivo } } : {}),
      boton: deSucursal
        ? { texto: "Entrar a mi cuenta", ruta: "/empresa" }
        : { texto: "Ver la vacante", ruta: `/empresa/vacantes/${d.id}` },
      pie: PIE_CUENTA,
    };
    if (d.que === "vacante") {
      return d.aprobada
        ? {
            ...comun,
            asunto: `Tu vacante ${cosa} ya está publicada`,
            titulo: "Tu vacante ya está publicada",
            parrafos: [`Revisamos ${cosa} y ya la pueden ver los candidatos.`],
          }
        : {
            ...comun,
            asunto: `Corrige tu vacante ${cosa} para publicarla`,
            titulo: "Falta un ajuste en tu vacante",
            parrafos: [
              `Revisamos ${cosa} y todavía no la publicamos. La dejamos como borrador, con todo lo que escribiste.`,
              "Corrígela y vuelve a publicarla.",
            ],
          };
    }
    return d.aprobada
      ? {
          ...comun,
          asunto: `Aprobamos tus cambios en ${cosa}`,
          titulo: "Tus cambios ya se ven",
          parrafos: [`Ya aplicamos los cambios que hiciste en ${cosa}.`],
        }
      : {
          ...comun,
          asunto: `No aprobamos tus cambios en ${cosa}`,
          titulo: "Tus cambios no se aplicaron",
          parrafos: [`Revisamos los cambios en ${cosa}. Sigue la versión anterior.`],
        };
  });

const cuenta = z
  .object({ que: z.enum(["suspendido", "activo", "borrada"]), motivo: nombre })
  .transform((d): Contenido => {
    const textos = {
      suspendido: {
        asunto: "Suspendimos tu cuenta de InariMex",
        titulo: "Suspendimos tu cuenta",
        parrafos: ["Mientras tanto no puedes entrar ni usar InariMex. Tus datos siguen guardados."],
        pie: "Te escribimos porque tienes una cuenta en InariMex.",
      },
      activo: {
        asunto: "Tu cuenta de InariMex está activa otra vez",
        titulo: "Ya puedes entrar",
        parrafos: ["Reactivamos tu cuenta. Todo sigue como lo dejaste."],
        pie: "Te escribimos porque tienes una cuenta en InariMex.",
      },
      borrada: {
        asunto: "Borramos tu cuenta de InariMex",
        titulo: "Borramos tu cuenta",
        parrafos: ["Borramos tu cuenta y tus datos. No se pueden recuperar."],
        pie: "Te escribimos porque tenías una cuenta en InariMex.",
      },
    }[d.que];
    return {
      ...textos,
      cita: { etiqueta: "Motivo", texto: d.motivo },
      boton:
        d.que === "activo"
          ? { texto: "Entrar", ruta: "/entrar" }
          : { texto: "Ir a InariMex", ruta: "/" },
    };
  });

const CUANDO = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});

const accesoNuevo = z
  .object({ dispositivo: nombre, cuando: z.iso.datetime({ offset: true }) })
  .transform(
    (d): Contenido => ({
      asunto: `Entraron a tu cuenta desde ${d.dispositivo}`,
      titulo: "Entraron desde un dispositivo nuevo",
      parrafos: [
        `Fue desde ${d.dispositivo}, el ${CUANDO.format(new Date(d.cuando))} (hora del centro de México).`,
        "Si fuiste tú, no tienes que hacer nada.",
        "Si no fuiste tú, crea una contraseña nueva ahora mismo con el botón. Así, quien haya entrado tendrá que salir.",
      ],
      boton: { texto: "No fui yo", ruta: "/recuperar" },
      pie: "Te escribimos para cuidar tu cuenta de InariMex. Nunca te pediremos tu contraseña.",
    }),
  );

/** Solo se ve en la app: por correo no le llegaría (D-122). */
const correoNoLlega = z.object({ motivo: z.enum(["rebote", "queja"]) }).transform(
  ({ motivo }): Contenido => ({
    asunto:
      motivo === "queja"
        ? "Dejé de escribirte porque marcaste un correo como no deseado"
        : "No te llegan mis correos. Revisa tu dirección",
    titulo: "No te llegan mis correos",
    parrafos: ["Entra a tu cuenta para revisarlo."],
    boton: { texto: "Ir a mi cuenta", ruta: "/cuenta" },
    pie: "Te aviso porque tienes una cuenta en InariMex.",
  }),
);

const accesoCambiado = z
  .object({ que: z.enum(["contrasena", "correo"]) })
  .transform(({ que }): Contenido => {
    const pie =
      "Te escribimos para cuidar tu cuenta de InariMex. Nunca te pediremos tu contraseña.";
    return que === "contrasena"
      ? {
          asunto: "Cambió la contraseña de tu cuenta de InariMex",
          titulo: "Cambió tu contraseña",
          parrafos: [
            "Si fuiste tú, no tienes que hacer nada.",
            "Si no fuiste tú, crea una nueva ahora mismo con el botón. Así, quien haya entrado tendrá que salir.",
          ],
          boton: { texto: "No fui yo", ruta: "/recuperar" },
          pie,
        }
      : {
          asunto: "Tu cuenta de InariMex ya usa otro correo",
          titulo: "Cambió el correo de tu cuenta",
          parrafos: [
            "Desde ahora se entra con el correo nuevo y ahí llegan los avisos. A este ya no te escribiremos.",
            "Para hacerlo se usó un código que llegó a este buzón. Si no fuiste tú, alguien más puede leerlo: cambia la contraseña de tu correo.",
          ],
          boton: { texto: "Ir a InariMex", ruta: "/" },
          pie,
        };
  });

const reporte = z.object({ vacante: nombre.nullable(), mensaje: nombre }).transform(
  (d): Contenido => ({
    asunto: `Revisamos un reporte sobre ${d.vacante ?? "una de tus vacantes"}`,
    titulo: "Ya revisamos un reporte",
    parrafos: [
      `Recibimos un reporte sobre ${d.vacante ?? "una de tus vacantes"} y ya lo revisamos.`,
    ],
    cita: { etiqueta: "Mensaje de InariMex", texto: d.mensaje },
    boton: { texto: "Entrar a mi cuenta", ruta: "/empresa" },
    pie: PIE_CUENTA,
  }),
);

// NT-18 · Cómo va una solicitud de headhunting (D-154).
const headhunting = z
  .object({
    puesto: nombre,
    momento: z.enum(["en_busqueda", "otra_vez", "terna_lista", "cerrada", "cancelada"]),
    mensaje: nombre.nullable(),
  })
  .transform(({ puesto, momento, mensaje }): Contenido => {
    const textos = {
      en_busqueda: {
        asunto: `Ya estamos buscando: ${puesto}`,
        titulo: "Ya empezamos la búsqueda",
        parrafo: `Estamos buscando a personas para ${puesto}. Te avisamos cuando tengamos a quién presentarte.`,
      },
      otra_vez: {
        asunto: `Seguimos buscando: ${puesto}`,
        titulo: "Seguimos buscando",
        parrafo: `Vamos a buscar a más personas para ${puesto}. Te avisamos cuando tengamos a quién presentarte.`,
      },
      terna_lista: {
        asunto: `Ya tenemos a quién presentarte: ${puesto}`,
        titulo: "Tu terna está lista",
        parrafo: `Encontramos a personas para ${puesto}. Entra a verlas y dinos quién te interesa.`,
      },
      cerrada: {
        asunto: `Cerramos tu búsqueda: ${puesto}`,
        titulo: "Cerramos tu búsqueda",
        parrafo: `Terminamos la búsqueda para ${puesto}. Si la necesitas otra vez, puedes pedirla cuando quieras.`,
      },
      cancelada: {
        asunto: `No pudimos tomar tu búsqueda: ${puesto}`,
        titulo: "Por ahora no podemos tomar tu búsqueda",
        parrafo: `Revisamos tu solicitud para ${puesto} y por ahora no la podemos atender.`,
      },
    }[momento];
    return {
      asunto: textos.asunto,
      titulo: textos.titulo,
      parrafos: [textos.parrafo],
      ...(mensaje ? { cita: { etiqueta: "Mensaje de InariMex", texto: mensaje } } : {}),
      boton: {
        texto: momento === "terna_lista" ? "Ver mi terna" : "Ver mi solicitud",
        ruta: "/empresa/headhunting",
      },
      pie: PIE_CUENTA,
    };
  });

const PENDIENTE = {
  reporte_peligro: "reporte de peligro",
  reporte: "reporte por revisar",
  respuesta_reporte: "contestó un reporte",
  headhunting: "pidió headhunting",
  terna_contestada: "contestó la terna de headhunting",
  empresa: "empresa por verificar",
  sucursal: "sucursal nueva por revisar",
  rfc: "RFC nuevo por revisar",
  vacante: "vacante por revisar antes de publicarse",
  cambio: "cambios por aprobar",
  lista_69b: "su RFC apareció en la lista 69-B del SAT",
};

const pendientes = z
  .object({
    nuevas: z
      .array(
        z.object({
          tipo: z.enum([
            "empresa",
            "sucursal",
            "rfc",
            "vacante",
            "cambio",
            "lista_69b",
            "reporte_peligro",
            "reporte",
            "respuesta_reporte",
            "headhunting",
            "terna_contestada",
          ]),
          empresa: nombre,
        }),
      )
      .min(1),
    total: z.number().int().positive(),
    /** Es el recordatorio de lo que lleva más de 1 día hábil (D-156). */
    atrasadas: z.boolean().default(false),
  })
  .transform(({ nuevas, total, atrasadas }): Contenido => {
    if (atrasadas) {
      return {
        asunto:
          total === 1
            ? `${nuevas[0]?.empresa} lleva más de 1 día hábil esperando`
            : `${total} pendientes llevan más de 1 día hábil esperando`,
        titulo: "Hay algo atrasado",
        parrafos: ["Esto sigue sin respuesta en el panel. Lo que lleva más tiempo está arriba."],
        lista: enLista(nuevas, (n) => `${n.empresa}: ${PENDIENTE[n.tipo]}`),
        boton: { texto: "Abrir el panel", ruta: "/admin" },
        pie: "Te escribimos porque eres administrador de InariMex.",
      };
    }
    const enLaLista = nuevas.filter((n) => n.tipo === "lista_69b");
    const peligro = nuevas.filter((n) => n.tipo === "reporte_peligro");
    const sinPlazo = [
      "lista_69b",
      "reporte_peligro",
      "reporte",
      "respuesta_reporte",
      "headhunting",
      "terna_contestada",
    ];
    const primera = nuevas[0]?.empresa;
    return {
      asunto:
        peligro.length > 0
          ? peligro.length === 1
            ? `Reporte de peligro sobre ${peligro[0]?.empresa}`
            : `${peligro.length} reportes de peligro por revisar`
          : enLaLista.length > 0
            ? enLaLista.length === 1
              ? `${enLaLista[0]?.empresa} apareció en la lista 69-B`
              : `${enLaLista.length} empresas aparecieron en la lista 69-B`
            : nuevas.length === 1
              ? `${primera} espera tu revisión`
              : `${nuevas.length} revisiones nuevas te esperan`,
      titulo: "Hay algo por revisar",
      parrafos: [
        ...(total > nuevas.length ? [`Con lo que ya estaba, son ${total} pendientes.`] : []),
        ...(nuevas.some((n) => !sinPlazo.includes(n.tipo))
          ? ["A las empresas les prometimos respuesta en hasta 1 día hábil."]
          : []),
      ],
      lista: enLista(nuevas, (n) => `${n.empresa}: ${PENDIENTE[n.tipo]}`),
      boton: { texto: "Abrir el panel", ruta: "/admin" },
      pie: "Te escribimos porque eres administrador de InariMex.",
    };
  });

// RNF-53 · El servidor empezó a fallar (D-151). El texto ya viene sin datos de personas.
const INTENTO = {
  contrasena: "Contraseña equivocada",
  codigo: "Código del correo equivocado",
  segundo_factor: "Código de administrador equivocado",
} as const;
// Muchos intentos de entrar en una hora (D-173). Solo cantidades.
const intentos = z
  .object({
    intentos: z
      .array(
        z.object({
          tipo: z.enum(["contrasena", "codigo", "segundo_factor"]),
          cuantos: z.number().int().positive(),
        }),
      )
      .min(1),
  })
  .transform(
    (d): Contenido => ({
      asunto: "Muchos intentos de entrar a InariMex",
      titulo: "Alguien puede estar adivinando contraseñas",
      parrafos: [
        "En una hora fallaron más intentos de entrar de lo normal. La app ya limita cuántos se pueden hacer.",
        ...(d.intentos.some((i) => i.tipo === "segundo_factor")
          ? [
              "Para llegar al código de administrador hay que saber la contraseña de uno. Si no fueron ustedes, cámbienla.",
            ]
          : []),
        "Del mismo tipo no se vuelve a avisar en 24 horas.",
      ],
      lista: enLista(d.intentos, (i) => `${INTENTO[i.tipo]}: ${i.cuantos} en una hora`),
      boton: { texto: "Ver la salud de la app", ruta: "/admin/salud" },
      pie: "Te escribimos porque eres administrador de InariMex.",
    }),
  );
// Una tarea programada dejó de terminar bien (D-174). Vienen los nombres de workers/tareas.ts.
const TAREA: Record<string, string> = {
  correos: "Mandar los correos",
  vacantes: "Vencer vacantes y mandar los resúmenes",
  limpieza: "Borrar los datos vencidos",
  "lista 69-B": "Actualizar la lista 69-B del SAT",
  administradores: "Avisar a los administradores",
};
const detenidas = z.object({ detenidas: z.array(nombre).min(1) }).transform(
  (d): Contenido => ({
    asunto:
      d.detenidas.length === 1
        ? "Una tarea automática se detuvo en InariMex"
        : `${d.detenidas.length} tareas automáticas se detuvieron en InariMex`,
    titulo: "Algo dejó de correr",
    parrafos: ["Ya pasó más tiempo del normal desde la última vez que terminó bien."],
    lista: enLista(d.detenidas, (t) => TAREA[t] ?? t),
    boton: { texto: "Ver la salud de la app", ruta: "/admin/salud" },
    pie: "Te escribimos porque eres administrador de InariMex.",
  }),
);
const fallas = z
  .object({
    fallas: z
      .array(z.object({ donde: nombre, texto: nombre, cuantos: z.number().int().positive() }))
      .min(1),
    total: z.number().int().positive(),
  })
  .transform(
    ({ fallas, total }): Contenido => ({
      asunto:
        total === 1
          ? `Algo está fallando en InariMex: ${fallas[0]?.donde}`
          : `${total} cosas están fallando en InariMex`,
      titulo: "Algo está fallando en el servidor",
      parrafos: ["Lo mismo no se vuelve a avisar en 7 días, aunque siga pasando."],
      lista: enLista(
        fallas,
        (f) => `${f.donde}: ${f.texto} (${f.cuantos === 1 ? "1 vez" : `${f.cuantos} veces`})`,
      ),
      boton: { texto: "Ver la salud de la app", ruta: "/admin/salud" },
      pie: "Te escribimos porque eres administrador de InariMex.",
    }),
  );

// RF-115 · Un mensaje nuevo en el hilo de una postulación. Al candidato lleva su nombre de empresa;
// a la empresa, sin nombres (como los demás avisos de postulantes). El contacto no se comparte aquí.
const mensaje = z
  .object({
    id: z.uuid(),
    titulo: nombre,
    de: z.enum(["empresa", "candidato"]),
    empresa: nombre.optional(),
    vacante: z.uuid().optional(),
  })
  .transform((d): Contenido => {
    if (d.de === "empresa") {
      return {
        asunto: `${d.empresa ?? "La empresa"} te escribió sobre ${d.titulo}`,
        titulo: "Tienes un mensaje nuevo",
        parrafos: [
          `${d.empresa ?? "La empresa"} te mandó un mensaje sobre tu postulación a ${d.titulo}.`,
          "Entra a tu postulación para leerlo y responder.",
        ],
        boton: { texto: "Ver el mensaje", ruta: `/candidato/postulaciones/${d.id}` },
        pie: PIE_CANDIDATO,
      };
    }
    return {
      asunto: `Tienes un mensaje nuevo en ${d.titulo}`,
      titulo: "Un postulante te escribió",
      parrafos: [
        `Alguien que se postuló a ${d.titulo} te mandó un mensaje.`,
        "Entra a la postulación para leerlo y responder.",
      ],
      boton: {
        texto: "Ver el mensaje",
        ruta: d.vacante ? `/empresa/vacantes/${d.vacante}/postulantes/${d.id}` : "/empresa",
      },
      pie: PIE_CUENTA,
    };
  });

const DIA_Y_HORA = new Intl.DateTimeFormat("es-MX", {
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Mexico_City",
});

const MODALIDAD = {
  presencial: "En persona",
  llamada: "Por llamada: te marcan al celular de tu CV",
  videollamada: "Por videollamada",
};

// NT-05, NT-06 (D-142) y no acudir si está en pausa (D-143). A la empresa, sin el nombre del candidato, como los demás avisos (D-083).
const entrevista = z
  .object({
    id: z.uuid(),
    entrevista: z.uuid(),
    vacante: z.uuid(),
    titulo: nombre,
    empresa: nombre,
    para: z.enum(["candidato", "empresa"]),
    momento: z.enum([
      "agendada",
      "cambiada",
      "cancelada",
      "recordatorio",
      "en_pausa",
      "reactivada",
      // Lo que respondió el candidato. Le llegan a la empresa (NT-42).
      "confirmo",
      "pidio_cambio",
      "cancelo",
      // Borró su cuenta (D-148).
      "sin_cuenta",
    ]),
    inicia_en: z.iso.datetime({ offset: true }),
    duracion_min: z.number().int().positive(),
    modalidad: z.enum(["presencial", "llamada", "videollamada"]),
    domicilio: nombre.nullable(),
    enlace: nombre.nullable(),
    quien_recibe: nombre.nullable(),
    indicaciones: nombre.nullable(),
    confirmada: z.boolean(),
    cambios: z.number().int().min(0),
    emitido: z.iso.datetime({ offset: true }),
  })
  .transform((d): Contenido => {
    const inicio = new Date(d.inicia_en);
    const cuando = DIA_Y_HORA.format(inicio);
    const cancelado = ["cancelada", "cancelo", "sin_cuenta"].includes(d.momento);
    const enLaEmpresa = {
      boton: {
        texto: "Ver la postulación",
        ruta: `/empresa/vacantes/${d.vacante}/postulantes/${d.id}`,
      },
      pie: PIE_CUENTA,
    };
    // Sin decir por qué ni acusar a nadie (SEGURIDAD-EMPRESAS, sección 5).
    if (d.momento === "en_pausa") {
      return {
        asunto: `Tu entrevista con ${d.empresa} está en pausa. No vayas por ahora`,
        titulo: "No vayas a tu entrevista por ahora",
        parrafos: [
          `Pusimos en pausa la entrevista del ${cuando} para ${d.titulo}. No es por ti ni por tu CV.`,
          "Te aviso si se reactiva. Mientras no te llegue ese aviso, no vayas, aunque la empresa te lo pida.",
        ],
        boton: botonDePostulacion(d.id),
        pie: PIE_CANDIDATO,
      };
    }
    if (d.momento === "pidio_cambio") {
      return {
        asunto: `Te piden otro horario para la entrevista de ${d.titulo}`,
        titulo: "Te piden otro horario",
        parrafos: [
          `La persona pidió cambiar la entrevista del ${cuando}.`,
          "Entra a su postulación para ver si te dejó un mensaje y proponerle otra hora.",
        ],
        ...enLaEmpresa,
      };
    }
    const deEmpresa = d.para === "empresa";
    const evento = {
      id: d.entrevista,
      version: d.cambios + (cancelado ? 1 : 0),
      cancelado,
      emitido: new Date(d.emitido),
      inicio,
      minutos: d.duracion_min,
      titulo: deEmpresa ? `Entrevista para ${d.titulo}` : `Entrevista con ${d.empresa}`,
      lugar: d.domicilio ?? d.enlace,
      notas: [
        ...(deEmpresa ? [] : [d.titulo]),
        ...(d.quien_recibe ? [`Recibe: ${d.quien_recibe}`] : []),
        ...(d.indicaciones ? [d.indicaciones] : []),
      ],
    };
    if (d.momento === "sin_cuenta") {
      return {
        asunto: `Se canceló la entrevista para ${d.titulo}`,
        titulo: "Se canceló una entrevista",
        parrafos: [
          `La persona de la entrevista del ${cuando} ya no tiene cuenta en InariMex. No la esperes.`,
          "Si la agregaste a tu calendario, abre el archivo adjunto para quitarla.",
        ],
        evento,
        // Su postulación ya no existe.
        boton: { texto: "Ver la vacante", ruta: `/empresa/vacantes/${d.vacante}` },
        pie: PIE_CUENTA,
      };
    }
    if (d.momento === "cancelo") {
      return {
        asunto: `Cancelaron la entrevista para ${d.titulo}`,
        titulo: "Se canceló una entrevista",
        parrafos: [
          `La persona canceló la entrevista del ${cuando}. No la esperes.`,
          "Si la agregaste a tu calendario, abre el archivo adjunto para quitarla.",
        ],
        evento,
        ...enLaEmpresa,
      };
    }
    if (cancelado) {
      return {
        asunto: `${d.empresa} canceló tu entrevista`,
        titulo: "Se canceló tu entrevista",
        parrafos: [
          `${d.empresa} canceló la entrevista del ${cuando} para ${d.titulo}. No tienes que ir.`,
          "Si la agregaste a tu calendario, abre el archivo adjunto para quitarla.",
        ],
        evento,
        boton: botonDePostulacion(d.id),
        pie: PIE_CANDIDATO,
      };
    }
    const detalles = {
      lista: [
        `${cuando} (hora del centro de México)`,
        `Dura ${d.duracion_min} minutos`,
        deEmpresa && d.modalidad === "llamada" ? "Por llamada" : MODALIDAD[d.modalidad],
        ...(d.domicilio ? [d.domicilio] : []),
        ...(d.enlace ? [d.enlace] : []),
        ...(d.quien_recibe ? [`Recibe: ${d.quien_recibe}`] : []),
      ],
      cita: d.indicaciones ? { etiqueta: "Indicaciones", texto: d.indicaciones } : undefined,
      evento,
    };
    if (d.momento === "confirmo") {
      return {
        asunto: `Confirmaron la entrevista para ${d.titulo}: ${cuando}`,
        titulo: "Ya confirmaron la entrevista",
        parrafos: [
          "La persona confirmó su entrevista. Ya puedes ver su contacto en su postulación.",
        ],
        ...detalles,
        ...enLaEmpresa,
      };
    }
    if (deEmpresa) {
      return {
        asunto: `Entrevista para ${d.titulo}: ${cuando}`,
        titulo: "Tienes una entrevista pronto",
        parrafos: [
          d.confirmada
            ? "La persona ya confirmó."
            : "La persona todavía no confirma. Puedes escribirle desde su postulación.",
        ],
        ...detalles,
        ...enLaEmpresa,
      };
    }
    const { asunto, titulo } = {
      agendada: {
        asunto: `${d.empresa} te invita a una entrevista`,
        titulo: "¡Tienes entrevista!",
      },
      cambiada: {
        asunto: `${d.empresa} cambió la hora de tu entrevista`,
        titulo: "Tu entrevista cambió de hora",
      },
      reactivada: {
        asunto: `Tu entrevista con ${d.empresa} sigue en pie`,
        titulo: "Tu entrevista ya no está en pausa",
      },
      recordatorio: {
        asunto: `Tu entrevista con ${d.empresa}: ${cuando}`,
        titulo: "Tu entrevista es pronto",
      },
    }[d.momento as "agendada" | "cambiada" | "reactivada" | "recordatorio"];
    return {
      asunto,
      titulo,
      parrafos: [
        `Es con ${d.empresa}, para ${d.titulo}.`,
        ...(d.confirmada ? [] : ["Entra a tu postulación para confirmar o pedir otro horario."]),
        "Nadie debe cobrarte por una entrevista. Si algo no te da confianza, no vayas y repórtalo en la app.",
      ],
      ...detalles,
      boton: botonDePostulacion(d.id),
      pie: PIE_CANDIDATO,
    };
  });

const DIA_Y_MES = new Intl.DateTimeFormat("es-MX", {
  timeZone: "America/Mexico_City",
  day: "numeric",
  month: "long",
});

const invitacionVacante = z
  .object({
    vacante: z.uuid(),
    titulo: nombre,
    empresa: nombre,
    municipio: nombre.nullable(),
    vence_en: z.iso.datetime({ offset: true }),
  })
  .transform(
    (d): Contenido => ({
      asunto: `${d.empresa} te invita a postularte a ${d.titulo}`,
      titulo: "Una empresa te invita a postularte",
      parrafos: [
        `${d.empresa} vio tu perfil y te invita a postularte a ${d.titulo}${d.municipio ? ` en ${d.municipio}` : ""}.`,
        `Mira la vacante y decide si te interesa. Tienes hasta el ${DIA_Y_MES.format(new Date(d.vence_en))}.`,
        "La empresa todavía no ve tu celular ni tu correo.",
      ],
      boton: { texto: "Ver la vacante", ruta: `/candidato/vacantes/${d.vacante}` },
      pie: "Te escribimos porque dejaste que las empresas vean tu perfil en InariMex.",
    }),
  );

const PESOS = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  maximumFractionDigits: 0,
});

/** "$12,000 a $14,000 al mes". */
function sueldo(min: number | null, max: number | null): string {
  if (min === null || max === null) return "sueldo por definir";
  const rango = min === max ? PESOS.format(min) : `${PESOS.format(min)} a ${PESOS.format(max)}`;
  return `${rango} al mes`;
}

const vacantesParaTi = z
  .object({
    /** Cuántas hay en total. En el correo van las que más coinciden. */
    total: z.number().int().positive(),
    vacantes: z
      .array(
        z.object({
          id: z.uuid(),
          titulo: nombre,
          empresa: nombre,
          municipio: nombre.nullable(),
          sueldo_min: z.number().nullable(),
          sueldo_max: z.number().nullable(),
        }),
      )
      .min(1),
  })
  .transform(({ total, vacantes }): Contenido => {
    const [unica] = vacantes;
    const sola = total === 1 && unica;
    const sobran = total - vacantes.length;
    return {
      asunto: sola
        ? `Vacante nueva para ti: ${unica.titulo}`
        : `${total} vacantes nuevas que te pueden quedar`,
      titulo: sola ? "Hay una vacante nueva para ti" : "Hay vacantes nuevas para ti",
      parrafos: ["Las comparé con tu CV. Entra para ver los detalles y decidir si te postulas."],
      lista: [
        ...vacantes.map(
          (v) =>
            `${v.titulo}, ${v.empresa}${v.municipio ? ` (${v.municipio})` : ""}: ${sueldo(v.sueldo_min, v.sueldo_max)}`,
        ),
        ...(sobran > 0 ? [`Y ${sobran} más`] : []),
      ],
      boton: sola
        ? { texto: "Ver la vacante", ruta: `/candidato/vacantes/${unica.id}` }
        : { texto: "Ver mis vacantes", ruta: "/candidato/vacantes" },
      pie: "Te escribimos porque tienes tu CV en InariMex. Es un correo al día como máximo.",
    };
  });

const pruebaPorTerminar = z
  .object({
    empresa: nombre,
    dias: z.number().int().min(0),
    termina: z.iso.datetime({ offset: true }),
    /** Cuántas tiene publicadas. */
    vacantes: z.number().int().min(0),
  })
  .transform((d): Contenido => {
    const cuando = d.dias === 0 ? "hoy" : d.dias === 1 ? "mañana" : `en ${d.dias} días`;
    const susVacantes =
      d.vacantes === 0
        ? "ya no podrás publicar vacantes"
        : `los candidatos dejan de ver ${d.vacantes === 1 ? "tu vacante publicada" : `tus ${d.vacantes} vacantes publicadas`}`;
    return {
      asunto: `Tu prueba gratis termina ${cuando}`,
      titulo: `Tu prueba termina ${cuando}`,
      parrafos: [
        `La prueba gratis de ${d.empresa} termina el ${DIA_Y_MES.format(new Date(d.termina))}.`,
        `Si para entonces no tienes un plan, ${susVacantes}, y tampoco podrás buscar talento ni invitar.`,
        "Las personas que ya se postularon siguen en tu cuenta. Tendrás 30 días más para contestarles.",
      ],
      boton: { texto: "Ver los planes", ruta: "/empresa/plan" },
      pie: PIE_CUENTA,
    };
  });

/** Cada tipo que acepta `correo_outbox.tipo`. Para agregar uno: aquí y en una migración. */
export const AVISOS = {
  verificacion_resuelta: verificacion,
  invitacion_equipo: invitacion,
  acceso_solicitado: acceso,
  vacantes_por_vencer: porVencer,
  vacantes_sin_atender: sinAtender,
  postulacion_enviada: enviada,
  postulacion_movida: movida,
  postulantes_nuevos: postulantes,
  seguridad_cambiada: seguridad,
  pendientes_admin: pendientes,
  falla_servidor: z.union([fallas, intentos, detenidas]),
  revision_resuelta: revision,
  cuenta_cambiada: cuenta,
  reporte_resuelto: reporte,
  acceso_cambiado: accesoCambiado,
  acceso_nuevo: accesoNuevo,
  correo_no_llega: correoNoLlega,
  mensaje_nuevo: mensaje,
  entrevista,
  headhunting,
  invitacion_vacante: invitacionVacante,
  vacantes_para_ti: vacantesParaTi,
  prueba_por_terminar: pruebaPorTerminar,
};
