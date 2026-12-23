/** Código QR para agregar InariMex a la app autenticadora, con la clave escrita por si no se puede escanear. */
export function ClaveNueva({ qr, clave }: { qr: string; clave: string }) {
  return (
    <div className="flex flex-col gap-4">
      <p>
        <strong className="text-navy">1.</strong> En tu app, agrega una cuenta y escanea este
        código:
      </p>
      <img
        src={qr}
        alt="Código QR para tu app autenticadora"
        width={208}
        height={208}
        className="self-center rounded-campo border border-mist bg-paper-2 p-3"
      />
      <details className="text-ink-soft">
        <summary className="min-h-11 cursor-pointer content-center text-sky-600">
          No puedo escanearlo
        </summary>
        <p>Escribe esta clave en tu app:</p>
        <code className="mt-2 block select-all break-all rounded-campo bg-sky-100 p-3 text-navy">
          {clave}
        </code>
      </details>
      <p>
        <strong className="text-navy">2.</strong> Escribe aquí el código que te aparece:
      </p>
    </div>
  );
}
