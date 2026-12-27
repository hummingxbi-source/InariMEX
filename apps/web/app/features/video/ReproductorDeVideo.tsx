/** El video de una postulación. `enlace` sale de `servicioDeVideo().ver()` y caduca en una hora. */
export function ReproductorDeVideo({
  enlace,
}: {
  enlace: { tipo: "marco" | "archivo"; url: string };
}) {
  const clase = "aspect-video w-full rounded-tarjeta bg-navy";
  if (enlace.tipo === "marco") {
    return (
      <iframe
        src={enlace.url}
        title="Video de la postulación"
        allow="encrypted-media; picture-in-picture; fullscreen"
        className={clase}
      />
    );
  }
  return (
    // biome-ignore lint/a11y/useMediaCaption: lo graba la persona; no hay subtítulos que mostrar.
    <video src={enlace.url} controls playsInline className={clase} />
  );
}
