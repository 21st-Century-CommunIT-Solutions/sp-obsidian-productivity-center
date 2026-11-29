<%*
/* ── New CLIENT note ─────────────────────────────────────────────────────
   Run with: Ctrl+P → "Templater: Create new note from template" → Client
   Asks a few questions, then files the note in "10 Clients".            */
const fromTitle = tp.file.title.startsWith("Untitled") ? "" : tp.file.title.replace(/^Client - /, "");
let name = (await tp.system.prompt("Client / organization name (e.g. CBTU NYC)", fromTitle)) || fromTitle || "New Client";
name = name.replace(/[\\/:*?"<>|#^\[\]]/g, "").trim();
const status = (await tp.system.suggester(["🟢 Active", "⚪ Prospect", "🟣 Dormant", "⚫ Former"], ["active", "prospect", "dormant", "former"], false, "Client status")) || "active";
const engagement = (await tp.system.suggester(["One-off projects", "Retainer (recurring monthly work)"], ["one-off", "retainer"], false, "How do they usually buy?")) || "one-off";
const spDefault = name.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
const spProject = ((await tp.system.prompt("Super Productivity PROJECT name for this client (no spaces — create it in SP with exactly this name)", spDefault)) || spDefault).replace(/\s+/g, "-");
const contact = (await tp.system.prompt("Main contact person (optional)", "")) || "";
const email = (await tp.system.prompt("Contact email (optional)", "")) || "";
const color = (await tp.system.suggester(["🟢 Green", "🔵 Blue", "🟡 Amber", "🟣 Purple", "🔴 Red", "🩵 Teal", "🟠 Orange", "⚫ Slate"],
  ["#2fa36b", "#3a7bd5", "#e0a526", "#8a63d2", "#d0453b", "#16a3b8", "#ea7a1b", "#5f6b7a"], false, "Card colour (use the same colour for the SP project)")) || "#3a7bd5";
await tp.file.move("10 Clients/Client - " + name);
-%>
---
type: client
name: <% JSON.stringify(name) %>
status: <% status %>
engagement: <% engagement %>
sp_project: <% JSON.stringify(spProject) %>
contact: <% JSON.stringify(contact) %>
email: <% JSON.stringify(email) %>
color: "<% color %>"
created: <% tp.date.now("YYYY-MM-DD") %>
tags:
  - client
cssclasses:
  - spo-client
---
# 🏢 <% name %>

```dataviewjs
await dv.view("90 System/Views/client-hub")
```

## 📂 Projects
![[Projects.base#Client projects]]

## 📝 About this client
- **What they do:** 
- **Website / key links:** 
- **How they like to work:** 

## ✅ Client-level to-dos
*Checkboxes here go to this client's SP project without a project tag (**Ctrl+Alt+S**).*


## 📚 Reference notes & meetings
![[Knowledge.base#For this note]]
