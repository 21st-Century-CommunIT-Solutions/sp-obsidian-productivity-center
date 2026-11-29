# Part 10 · Reference

## Property dictionary {#properties}

**Client notes** (`type: client`, in `10 Clients`, named `Client - <Name>`)

| Property | Example | Meaning |
|---|---|---|
| `name` | `"Demo Client"` | Display name |
| `status` | `active` | `prospect` · `active` · `dormant` · `former` |
| `engagement` | `one-off` | `one-off` or `retainer` |
| `sp_project` | `"Demo-Client"` | The SP project's exact name |
| `contact`, `email` | | Main contact |
| `color` | `"#3a7bd5"` | Card colour (use the same in SP) |
| `claude_project` | *(optional)* | A Claude Project for client-wide work |

**Project notes** (`type: project`, in `20 Projects`)

| Property | Example | Meaning |
|---|---|---|
| `client` | `"[[Client - Demo Client]]"` | Link to the client note |
| `status` | `active` | `lead` → `proposal` → `active` → `on-hold` → `delivered` → `closed` (or `lost`) |
| `billing` | `fixed` | `fixed` · `retainer` · `internal` |
| `fee` | `3000` | Plain number |
| `start`, `deadline` | `2027-01-15` | Dates as `YYYY-MM-DD` |
| `sp_tag` | `"website-build"` | The SP tag's exact name |
| `claude_project` | `"Website build"` | The Claude Project's exact name |
| `novamira_server` | `"novamira-demo-client"` | *(websites)* The Novamira connector's name |

**Session notes** (`type: session`, in `70 Sessions`, written by the Bridge): `claude_project`, `client`, `project`, `session_url`,
`started`, `ended`, `log_parts`, `active_minutes`, `minutes_by_day`, `journal`, `assets`.

**Inline fields on lines:** `[amount:: 1500]`, `[invoiced:: 2026-11-30]`, due `📅 YYYY-MM-DD`, done `✅ YYYY-MM-DD`, `#payment`.

## Folder map {#folders}

| Folder | What lives there |
|---|---|
| `00 Command Center` | Command Center, Focus Panel, Setup Check, How this vault works |
| `10 Clients` | One note per client |
| `20 Projects` | One note per project |
| `30 Daily` | Daily notes `YYYY-MM-DD` with the automatic Work Log |
| `40 Meetings` | Meeting notes |
| `50 Reference/<Client>` | Reference notes, Claude deliverables (`Assets/`), Novamira memory copies |
| `70 Sessions` | Claude session notes; `Journals/` (word-for-word journals); `Transcripts/` (when a transcript exists) |
| `90 System/Bases`, `Views`, `Templates` | The dashboards and templates |
| `90 System/Briefs` | Project briefs and Weekly Digest (written by the Bridge) |
| `90 System/Exchange` | Claude ↔ Bridge requests and the registry (don't edit) |
| `90 System/Claude` | The skill's vault copy and the Claude Project instructions template |
| `90 System/Novamira` | Master Prompt and memory prompts |
| `90 System/Scripts` | Backup and version-history scripts; `claude/` logger scripts |
| `copilot/copilot-custom-prompts` | The five SPO Copilot commands |

## How Claude and the Bridge talk {#exchange}

Claude never needs SP or Obsidian to be reachable from the internet. It works through **plain files** in `90 System/Exchange`:

1. Every few minutes the Bridge writes **`registry.json`**: your clients, projects, the Claude Project mapping, session notes and SP's open tasks.
2. Claude reads the registry, does the work, and writes a **request** (a small JSON file) into `commands/after-update/`, for example
   "file this session log", "create these tasks", "add 25 minutes to this task".
3. While Obsidian is open, the Bridge picks the request up within ~15 seconds, does it (in the vault and through SP's API), writes the
   answer to `results/` and moves the request to `processed/`. If Obsidian or SP is closed, the request waits.

| Request (`action`) | What the Bridge does |
|---|---|
| `session_log` | Creates or extends the session note, embeds the journal, adds the Ops Log line, creates the agreed tasks once, keeps the session's SP time task |
| `create_tasks` | SP tasks under the client's project + project tag, and checkboxes in the project note |
| `ops_log` | One timestamped Ops Log line (once per key) |
| `add_time`, `start_task`, `stop`, `complete_task` | SP timer and time actions |
| `refresh` | Rewrite the registry now |

## Glossary {#glossary}

| Term | Meaning |
|---|---|
| **Vault** | Your Obsidian folder; every note is a plain Markdown file in it |
| **Property** | A `name: value` line at the top of a note (the grey box); the dashboards read them |
| **Brief** | A short summary of a project, written by the Bridge, for Copilot and Claude |
| **Ops Log** | A project's running diary of timestamped lines |
| **Work Log** | The automatic list of tracked time in each daily note |
| **Journal** | Claude's word-for-word record of a session, kept in the vault as the session runs |
| **Registry** | `registry.json`, the Bridge's summary of your vault and SP for Claude |
| **Skill** | Instructions Claude loads when a task matches (here: sp-obsidian-session-logger) |
| **MCP / connector** | The standard way Claude connects to other tools, e.g. Novamira on your WordPress site |
| **Standing rule** | A rule saved in a site's Novamira memory that Claude must read before acting |

## Credits and licence {#credits}

- **SP+Obsidian Productivity Center** © 2026 **21st Century CommunIT Solutions**. The kit (vault, SP+Obsidian Bridge, skill, prompts,
  scripts and this guide) is released under the **MIT licence**. It's the generic edition of the 21CCS Command Center.
- **Information and inquiries** (not support): **Cornell D. Green — [cornellgreen@communitsolutions.com](mailto:cornellgreen@communitsolutions.com)**
- Built on: [Super Productivity](https://super-productivity.com/) (Johannes Millan), [Obsidian](https://obsidian.md/),
  [FlowTask For Super Productivity](https://community.obsidian.md/plugins/flowtask-super-productivity) (Gilberto Olimpio Jr.),
  Dataview, Templater, Tasks, Homepage, Copilot, Smart Connections, [Ollama](https://ollama.com/), [Claude](https://claude.com/)
  (Anthropic) and [Novamira](https://novamira.ai/) (Dynamic.ooo). Each is covered by its own licence and is not part of this kit.
- Product names, prices and menus change. This guide was checked on 29 November 2026; if a menu has moved, search the app's settings for the setting's name.
