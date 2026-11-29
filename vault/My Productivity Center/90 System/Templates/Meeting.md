<%*
/* ── New MEETING note ── links the meeting to a project (and its client). */
const projects = app.vault.getMarkdownFiles()
  .filter((f) => app.metadataCache.getFileCache(f)?.frontmatter?.type === "project")
  .sort((a, b) => a.basename.localeCompare(b.basename));
const proj = await tp.system.suggester(projects.map((f) => f.basename), projects, false, "Which project is this meeting about? (Esc = none)");
const pfm = proj ? app.metadataCache.getFileCache(proj)?.frontmatter : null;
const client = pfm?.client ? String(pfm.client) : "";
const topic = ((await tp.system.prompt("Meeting topic (e.g. Kickoff call)", "")) || "Meeting").replace(/[\\/:*?"<>|#^\[\]]/g, "").trim();
const who = (await tp.system.prompt("Attendees (comma separated, optional)", "")) || "";
const day = tp.date.now("YYYY-MM-DD");
await tp.file.move("40 Meetings/" + day + " " + (proj ? proj.basename + " - " : "") + topic);
-%>
---
type: meeting
date: <% day %>
project: <% proj ? '"[[' + proj.basename + ']]"' : '""' %>
client: <% client ? JSON.stringify(client) : '""' %>
attendees: <% JSON.stringify(who.split(",").map((s) => s.trim()).filter(Boolean)) %>
tags:
  - meeting
---
# 🗣 <% topic %> — <% tp.date.now("MMM D, YYYY") %>

**Project:** <% proj ? "[[" + proj.basename + "]]" : "—" %>  ·  **Attendees:** <% who || "—" %>

## Agenda
- 

## Notes
- <% tp.file.cursor() %>

## Decisions
- 

## Action items
*One checkbox per action item; **Ctrl+Alt+S** sends them to the project's Super Productivity tag.*

