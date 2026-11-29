# Part 1 · Welcome

## What you are building {#welcome}

The **SP+Obsidian Productivity Center** is a free, local-first "control room" for a one-person business. It joins three apps
that each do one job well, plus an optional fourth for WordPress work:

| App | Its job | Think of it as |
|---|---|---|
| **Super Productivity** (SP) | Today's to-do list, timers, scheduling | your **desk**: what you're doing right now |
| **Obsidian** | Clients, projects, money, notes and the permanent record of what happened | your **filing cabinet** |
| **Claude Desktop** | The AI that does the work with you, then files a complete record of every session into Obsidian and its time into SP | your **assistant who keeps the books** |
| **Novamira** *(optional)* | Lets Claude work inside your WordPress sites, with a memory of each site | your assistant's **hands on the website** |

Two small add-ons glue them together:

- **FlowTask** (a free Obsidian plugin by Gilberto Olimpio Jr.) keeps checkboxes in Obsidian and tasks in SP in step: tick one, the other ticks too.
- **SP+Obsidian Bridge** (included in the starter kit) files tasks under the right client and project, runs the timer from Obsidian,
  writes a daily **Work Log** of your tracked time, keeps an **Ops Log** in each project, and lets Claude file its session logs.

**When you finish, you will have:**

- A **Command Center** page that opens with Obsidian: every project's status, deadlines, money owed and time tracked.
- One click (well, one key: **Ctrl+Alt+S**) to send a to-do from a project note to Super Productivity, already filed under the right client.
- A **Work Log** in each day's note, written automatically from your SP timers.
- **Claude sessions that document themselves:** every chat with Claude about a project leaves a session note (what you asked,
  what was decided, what was delivered, what's next), a word-for-word **journal**, the files it made, the next steps as tasks,
  and the time it took, in Obsidian and SP, without you typing any of it.
- *(Optional)* Claude working directly in your WordPress sites through **Novamira**, with each site's memory copied into your vault.
- *(Optional)* A free local AI (**Ollama** + **Copilot**) that answers questions about your own notes.

> [!info] Who made this
> This system is the generic edition of the **21CCS Command Center** that 21st Century CommunIT Solutions uses every day to run
> its client work. It is shared under the MIT licence. Questions and inquiries (not support):
> **Cornell D. Green — cornellgreen@communitsolutions.com**.

## How to use this guide {#how-to-use}

- Work through it **in order** the first time. Parts 2–5 are the setup (about **3 hours**, and you can stop between chapters).
  Parts 6–9 are how to use and look after it. Part 10 is reference.
- Every step is written for someone who has **never used any of these apps**. If you already know one, skim its chapter.
- Coloured boxes mean:

> [!check] Check
> How to confirm a step worked before you move on.

> [!tip] Tip
> Something that makes life easier.

> [!warning] Watch out
> A common mistake, and how to avoid it.

> [!danger] Stop
> Something that can lose data or money. Read it twice.

- `Text like this` is something you type or copy exactly. Grey boxes with a **Copy** button are ready to paste.
- **Bold › Arrows** mean menu paths, e.g. **Settings › Community plugins**.
- Wherever this guide says **your vault folder**, it means the folder where you put the starter vault in {{ref:vault}},
  for example `C:\Users\Dana\Documents\My Productivity Center`.

## The rules of the system ("how we do it") {#rules}

Everything in this system hangs on **four names that must match exactly**. Learn these once and the rest follows.

| Level | In Super Productivity | In Obsidian | In Claude |
|---|---|---|---|
| **Client** (who pays you) | a **project**, e.g. `Demo-Client` | a **client note** in `10 Clients`, whose `sp_project` property says `Demo-Client` | — |
| **Project** (a piece of work for a client) | a **tag**, e.g. `website-build` | a **project note** in `20 Projects`, whose `sp_tag` says `website-build` and whose `client` links to the client note | a **Claude Project** named exactly as the project note's `claude_project` property, e.g. `Website build` |
| **Task** (one thing to do) | a **task** in the client's SP project, with the project's tag | a **checkbox** in the project note (with a hidden `%%sp-id:…%%` marker once sent) | next steps you agree with Claude become these |
| **Work session** | a task **"🤖 Claude session — title"** holding the session's minutes | a **session note** in `70 Sessions` + a **journal** in `70 Sessions/Journals` | one **chat** inside the Claude Project |

Said in plain words:

1. **One SP project per client.** Names have no spaces: `Demo-Client`, not `Demo Client`.
2. **One SP tag per project.** Lower-case with hyphens: `website-build`.
3. **One Claude Project per project note.** The client "comes along" automatically, because the project note links to its client.
4. **One chat per work session.** Start a new chat inside the right Claude Project for each new piece of work; Claude files each chat as its own session note.

> [!tip] What about client-wide work?
> If a client only ever has one project, one Claude Project for that project covers it. If you want a Claude Project for
> general, client-wide work (billing questions, a client's whole account), put `claude_project: "<name>"` on the **client note**
> instead; Claude then files those sessions against the client.

> [!example] The worked example in your starter vault
> - Client note **Client - Demo Client** → `sp_project: "Demo-Client"`
> - Project note **Website build** → `client: [[Client - Demo Client]]`, `sp_tag: "website-build"`, `claude_project: "Website build"`
> - In SP: project **Demo-Client**, tag **website-build**
> - In Claude: a Claude Project called **Website build**
> - A finished session: **2026-11-29 Website build - Sitemap draft** in `70 Sessions`, with its journal and the sitemap it produced in `50 Reference/Demo Client`.

## What you need {#needs}

| Item | Needed? | Cost | Notes |
|---|---|---|---|
| A Windows 10 or 11 PC (64-bit) | Required | — | 8 GB RAM is enough; 16 GB+ if you add local AI. |
| **Super Productivity** | Required | Free (open source) | Desktop app only: the web version can't talk to Obsidian. |
| **Obsidian** | Required | Free, including business use | |
| **Claude account on a paid plan** (Pro or higher) | Required | Monthly subscription | Folder access from Claude sessions needs the desktop app and a paid plan. |
| **Claude Desktop** | Required | Free download | |
| The **starter kit** (this guide's ZIP) | Required | Free (MIT) | Vault, plugin, skill, prompts, scripts. |
| A **WordPress site** + **Novamira** | Optional | Novamira is free; **Novamira Pro** (memory) is paid | For website work. {{ref:novamira-why}}. |
| **Node.js** | Optional | Free | Only for connecting Claude to WordPress test sites on your own PC. |
| **Git for Windows** | Optional | Free | Adds a full version history of your vault ({{ref:backups}}). |
| **Ollama** | Optional | Free | Local AI for vault questions ({{ref:local-ai}}). |
| **gplplugins.club** Lifetime membership | Optional | One-time fee | Premium WordPress plugins and themes ({{ref:gpl}}). |

> [!warning] One PC
> Super Productivity, Obsidian and Claude Desktop must all run on **the same PC**. Obsidian talks to SP over the PC's own
> internal address (`127.0.0.1`), and Claude reaches your vault through Claude Desktop on that PC.
