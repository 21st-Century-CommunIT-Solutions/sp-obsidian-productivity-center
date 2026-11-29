<p align="center"><img src="21CCS-logo.png" width="140" alt="21st Century CommunIT Solutions"></p>

# SP+Obsidian Productivity Center

**A free, local-first control room for freelancers and solo consultants on Windows 10/11:**
**Super Productivity** (to-dos and timers) + **Obsidian** (clients, projects, money, records) + **Claude Desktop**
(an AI assistant that documents every work session for you) + optional **WordPress/Novamira** and **local AI**.

By **21st Century CommunIT Solutions** · the generic edition of the *21CCS Command Center* · MIT licence.
Information and inquiries (not support): **Cornell D. Green — cornellgreen@communitsolutions.com**

## Start here

1. **[Download the kit (ZIP)](https://github.com/21st-Century-CommunIT-Solutions/sp-obsidian-productivity-center/archive/refs/heads/main.zip)** (or the green **Code** button › **Download ZIP**).
2. Extract it and open **`guide/SP+Obsidian Productivity Center - Field Guide.html`** in your browser.
3. Follow the guide from Chapter 1. It assumes nothing is installed yet and takes about three hours, in short sittings.

## What's inside

| Folder | Contents |
|---|---|
| `guide/` | The **Field Guide**: a single HTML file with every step, download link and setting |
| `vault/My Productivity Center/` | A ready-made Obsidian vault: Command Center dashboards, client/project/meeting templates, Bases, Copilot commands, a worked example (*Demo Client / Website build*) |
| `vault/…/.obsidian/plugins/sp-obsidian-bridge/` | **SP+Obsidian Bridge**: files tasks into Super Productivity, runs the timer from Obsidian, writes the daily Work Log and Ops Log, briefs, and files Claude's session logs |
| `skill/sp-obsidian-session-logger.zip` | The **Claude skill**: upload in Claude › Customize › Skills. Briefs from the vault, keeps a word-for-word session journal, files deliverables, logs time |
| `skill/sp-obsidian-session-logger/` | The same skill, unzipped (SKILL.md + logger scripts) |
| `vault/…/90 System/Novamira/` | Master Prompt for WordPress + Novamira Pro, and memory prompts |
| `vault/…/90 System/Scripts/` | Daily backup and optional Git version-history scripts |

## The rules ("how we do it")

| | Super Productivity | Obsidian | Claude |
|---|---|---|---|
| **Client** | a project (`Demo-Client`) | a client note (`sp_project`) | — |
| **Project** | a tag (`website-build`) | a project note (`sp_tag`, `claude_project`) | a **Claude Project** (`Website build`) |
| **Work session** | task "🤖 Claude session — …" with its minutes | session note + journal in `70 Sessions` | one **chat** in that Claude Project |

## Requirements

Windows 10/11 (64-bit) · [Super Productivity](https://super-productivity.com/) · [Obsidian](https://obsidian.md/download) 1.14+ ·
[Claude Desktop](https://claude.com/download) with a paid Claude plan · optional: [Novamira](https://novamira.ai/) on your WordPress sites,
[Ollama](https://ollama.com/download), [Git for Windows](https://git-scm.com/download/win), [Node.js](https://nodejs.org/en/download).

## Updating

Watch this repository (**Watch › Custom › Releases**) to hear about new versions. Claude also checks [`VERSION`](VERSION) once per
session while logging. See the guide's *Updating the kit and the skill* chapter and [`CHANGELOG.md`](CHANGELOG.md).

## Licence and credits

MIT. See [LICENSE](LICENSE). Super Productivity, Obsidian, FlowTask, Dataview, Templater, Tasks, Homepage, Copilot,
Smart Connections, Ollama, Claude and Novamira belong to their authors and aren't included.
