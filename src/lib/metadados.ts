export function metadadosNina(titulo: string, descricao: string) {
  return { meta: [
    { title: `${titulo} | Nina` },
    { name: "description", content: descricao },
    { property: "og:title", content: `${titulo} | Nina` },
    { property: "og:description", content: descricao },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] };
}