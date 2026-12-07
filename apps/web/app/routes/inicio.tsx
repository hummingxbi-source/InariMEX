import type { Route } from "./+types/inicio";

export function meta(_: Route.MetaArgs) {
  return [{ title: "InariMex" }, { name: "description", content: "Cada talento tiene su lugar." }];
}

export default function Inicio() {
  return (
    <main>
      <h1>InariMex</h1>
      <p>Cada talento tiene su lugar.</p>
    </main>
  );
}
