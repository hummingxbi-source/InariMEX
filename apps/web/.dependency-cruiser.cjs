// Reglas de capas de docs/ARQUITECTURA.md, sección 3. El CI falla si alguna se rompe.
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "supabase-solo-en-repositorios-y-nucleo",
      comment: "Solo server/dominios/*/repositorios y server/nucleo importan @supabase/*.",
      severity: "error",
      from: { pathNot: "^server/(nucleo|dominios/[^/]+/repositorios)/" },
      to: { path: "@supabase/" },
    },
    {
      name: "interfaz-no-importa-server",
      comment:
        "Los componentes de interfaz no importan de server/: los datos llegan por loaders y actions.",
      severity: "error",
      from: { path: "^app/(features|pwa|componentes)/" },
      to: { path: "^server/" },
    },
    {
      name: "dominios-solo-por-su-index",
      comment: "Un dominio solo importa de otro lo que ese dominio exporta en su index.ts.",
      severity: "error",
      from: { path: "^server/dominios/([^/]+)/" },
      to: {
        path: "^server/dominios/([^/]+)/.+",
        pathNot: ["^server/dominios/$1/", "^server/dominios/[^/]+/index.ts$"],
      },
    },
    {
      name: "cliente-de-servicio-solo-en-plataforma-y-nucleo",
      comment: "clienteDeServicio() salta RLS: solo plataforma/ y nucleo/, con aprobación de C.",
      severity: "error",
      from: { pathNot: "^server/(nucleo|dominios/plataforma)/" },
      to: { path: "^server/nucleo/supabase/servicio.ts$" },
    },
    {
      name: "sin-ciclos",
      severity: "error",
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "(^|/).react-router/" },
    tsConfig: { fileName: "tsconfig.json" },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
    },
  },
};
