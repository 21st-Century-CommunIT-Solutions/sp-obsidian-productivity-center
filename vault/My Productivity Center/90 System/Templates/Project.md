<%*
/* ── New PROJECT note ────────────────────────────────────────────────────
   Run with: Ctrl+P → "Templater: Create new note from template" → Project
   Asks a few questions, writes the properties, files it in "20 Projects". */
const clients = app.vault.getMarkdownFiles()
  .filter((f) => app.metadataCache.getFileCache(f)?.frontmatter?.type === "client")
  .sort((a, b) => a.basename.localeCompare(b.basename));
const clientFile = await tp.system.suggester(clients.map((f) => f.basename.replace(/^Client - /, "")), clients, false, "Which client is this project for? (Esc = none yet)");
const clientName = clientFile ? clientFile.basename.replace(/^Client - /, "") : "";
const fromTitle = tp.file.title.startsWith("Untitled") ? "" : tp.file.title;
let name = (await tp.system.prompt("Project name (e.g. " + (clientName || "CBTU NYC") + " - Event Platform)", fromTitle || (clientName ? clientName + " - " : ""))) || fromTitle || "New Project";
name = name.replace(/[\\/:*?"<>|#^\[\]]/g, "").trim();
const status = (await tp.system.suggester(["⚪ Lead", "🟡 Proposal", "🟢 Active", "🟣 On hold", "🔵 Delivered", "⚫ Closed", "🔴 Lost"],
  ["lead", "proposal", "active", "on-hold", "delivered", "closed", "lost"], false, "Project status")) || "active";
const billing = (await tp.system.suggester(["Fixed fee", "Retainer (monthly)", "Internal / unbilled"], ["fixed", "retainer", "internal"], false, "Billing type")) || "fixed";
let feeTxt = billing === "internal" ? "" : ((await tp.system.prompt(billing === "retainer" ? "Monthly retainer amount — numbers only (e.g. 750)" : "Fixed fee — numbers only (e.g. 4500)", "")) || "");
const fee = Number(String(feeTxt).replace(/[^0-9.]/g, "")) || 0;
let deadline = (await tp.system.prompt("Target delivery date YYYY-MM-DD (leave blank if none)", "")) || "";
if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline.trim())) deadline = ""; else deadline = deadline.trim();
const tagDefault = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
const spTag = ((await tp.system.prompt("Super Productivity TAG for this project (lowercase, no spaces — create it in SP)", tagDefault)) || tagDefault).toLowerCase().replace(/\s+/g, "-");
const claudeProject = ((await tp.system.prompt("Claude Project for this work (exact name as in Claude; blank = none)", "")) || "").trim();
let plan = "none";
if (billing === "fixed" && fee) plan = (await tp.system.suggester(["50% deposit / 50% on delivery", "40% / 30% / 30% milestones", "One payment on delivery", "I'll add payments myself"], ["50-50", "40-30-30", "single", "none"], false, "Payment plan")) || "none";
if (billing === "retainer" && fee) plan = "retainer";
const today = tp.date.now("YYYY-MM-DD");
const end = deadline || "";
const pay = (label, pct, due) => `- [ ] ${label} [amount:: ${Math.round(fee * pct)}]${due ? " 📅 " + due : ""} #payment`;
let payLines = [];
if (plan === "50-50") payLines = [pay("Deposit (50%)", 0.5, today), pay("Final payment (50%)", 0.5, end)];
if (plan === "40-30-30") payLines = [pay("Milestone 1 — kickoff (40%)", 0.4, today), pay("Milestone 2 — mid-project (30%)", 0.3, ""), pay("Milestone 3 — delivery (30%)", 0.3, end)];
if (plan === "single") payLines = [pay("Payment on delivery (100%)", 1, end)];
if (plan === "retainer") payLines = [pay("Retainer — " + tp.date.now("MMMM YYYY"), 1, today)];
if (!payLines.length) payLines = ["- [ ] Payment description [amount:: 0] 📅 " + today + " #payment"];
await tp.file.move("20 Projects/" + name);
-%>
---
type: project
client: <% clientFile ? '"[[' + clientFile.basename + ']]"' : '""' %>
status: <% status %>
billing: <% billing %>
fee: <% fee || "" %>
start: <% today %>
deadline: <% deadline %>
sp_tag: <% JSON.stringify(spTag) %>
claude_project: <% JSON.stringify(claudeProject) %>
created: <% today %>
tags:
  - project
cssclasses:
  - spo-project
---
# 📂 <% name %>

```dataviewjs
await dv.view("90 System/Views/project-hub")
```

> [!abstract] Scope
> What is being delivered, for whom, and what "done" looks like.

## 🎯 Deliverables
*Type each deliverable as a checkbox, e.g.* `- [ ] Draft the homepage 📅 2026-11-01` *— then press **Ctrl+Alt+S** on it to send it to Super Productivity. Indented checkboxes under a sent task become its subtasks.*


## 💵 Payments
<% payLines.join("\n") %>

## 🛠 Ops Log

**<% tp.date.now("YYYY-MM-DD HH:mm:ss") %>** - Project note created.

## 📚 Related notes & meetings
![[Knowledge.base#For this note]]
