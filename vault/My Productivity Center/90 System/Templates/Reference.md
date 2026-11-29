<%*
/* ── New REFERENCE note (how-tos, research, specs, audits, prompts) ── */
const pick = (t) => app.vault.getMarkdownFiles().filter((f) => app.metadataCache.getFileCache(f)?.frontmatter?.type === t).sort((a, b) => a.basename.localeCompare(b.basename));
const projects = pick("project");
const proj = await tp.system.suggester(["(not project-specific)"].concat(projects.map((f) => f.basename)), [null].concat(projects), false, "Which project does this belong to?");
let client = "";
if (proj) client = String(app.metadataCache.getFileCache(proj)?.frontmatter?.client || "");
else {
  const clients = pick("client");
  const c = await tp.system.suggester(["(general / internal)"].concat(clients.map((f) => f.basename)), [null].concat(clients), false, "Which client? (optional)");
  if (c) client = "[[" + c.basename + "]]";
}
const topic = (await tp.system.prompt("Topic keyword(s), e.g. wordpress, ssl, crm", "")) || "";
-%>
---
type: reference
client: <% client ? JSON.stringify(client) : '""' %>
project: <% proj ? '"[[' + proj.basename + ']]"' : '""' %>
topic: <% JSON.stringify(topic) %>
created: <% tp.date.now("YYYY-MM-DD") %>
---
# <% tp.file.title %>

<% tp.file.cursor() %>
