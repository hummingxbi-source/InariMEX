import type { ReactNode } from "react";
import { Link } from "react-router";
import { MarcoCandidato } from "../cv/MarcoCandidato";
import { MarcoEmpresa } from "../vacantes/MarcoEmpresa";

/** Pantallas de la cuenta que comparten candidato y empresa: cada quien ve su propio marco. */
export function MarcoCuenta({
  rol,
  titulo,
  children,
}: {
  rol: "candidato" | "empresa";
  titulo: string;
  children: ReactNode;
}) {
  if (rol === "empresa") {
    return (
      <MarcoEmpresa titulo={titulo} regresar={{ a: "/empresa", texto: "Mi empresa" }}>
        {children}
      </MarcoEmpresa>
    );
  }
  return (
    <MarcoCandidato>
      <h1 className="text-2xl font-semibold text-navy sm:text-3xl">{titulo}</h1>
      {children}
      <Link
        to="/candidato"
        className="inline-flex min-h-11 items-center text-sky-600 underline-offset-4 hover:underline"
      >
        Volver a mi inicio
      </Link>
    </MarcoCandidato>
  );
}
