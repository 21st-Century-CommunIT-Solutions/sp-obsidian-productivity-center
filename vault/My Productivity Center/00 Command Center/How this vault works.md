---
type: system
---
# 📘 How this vault works (one-page reference)

*SP+Obsidian Productivity Center — by 21st Century CommunIT Solutions. The Field Guide explains every step.*

This page is the short version you keep open.

## Two apps, one job each
| | Super Productivity (SP) | Obsidian |
|---|---|---|
| **Role** | The *front end*: today's list, timers, focus, scheduling | The *back end*: clients, projects, money, knowledge, the record of what happened |
| **Client** | one SP **project** per client (name = `sp_project`) | one note in `10 Clients` |
| **Project** | one SP **tag** per project (name = `sp_tag`) | one project note (`type: project`) |
| **Task** | an SP task | a checkbox line in the project note, with a hidden `%%sp-id:…%%` marker |

## The note types (`type` property)
`client` · `project` · `daily` · `meeting` · `reference` · `event` · `moc` · `personal` · `system`

## Status values
- **Projects:** `lead` → `proposal` → `active` → `on-hold` → `delivered` → `closed` (or `lost`)
- **Clients:** `prospect` · `active` · `dormant` · `former`

## Hotkeys (Obsidian)
| Keys | Does |
|---|---|
| **Ctrl+Alt+S** | Send the checkbox line(s) under the cursor to SP (right client project + project tag) |
| **Ctrl+Alt+G** | Start tracking the task on this line — or pick one of this note's tasks |
| **Ctrl+Alt+P** | Stop (pause) tracking |
| **Ctrl+Alt+O** | Add a timestamped Ops Log entry to this note |
| **Ctrl+Alt+W** | Update today's Work Log from SP now |
| **Ctrl+Alt+Q** | FlowTask quick capture (task straight into SP) |
| **Ctrl+Alt+F** | FlowTask task panel |
| **Ctrl+Alt+R** | Show/hide the right sidebar (Focus Panel) |
| **Ctrl+Alt+M** | New note from any template |
| **Ctrl+Alt+Shift+P / C / M / R** | New Project / Client / Meeting / Reference note |
| **Ctrl+Alt+4** | Insert a payment line |
| **Ctrl+Alt+B** | Refresh the project briefs & Weekly Digest (`90 System/Briefs`) now |
| **Ctrl+Alt+Shift+S** | Copilot: project status (open a project's brief first) |
| **Ctrl+Alt+Shift+W** | Copilot: weekly review |
| **Ctrl+Alt+Shift+T** | Copilot: turn selected text into task lines (then Ctrl+Alt+S) |
| **Ctrl+Alt+Shift+O** | Copilot: turn selected text into an Ops Log line |
| **Ctrl+Alt+Shift+H** | Copilot: “Context for Claude” block to paste into a Claude session |
| **Ctrl+Alt+H** | Open the Command Center (Homepage) |
| **Ctrl+Alt+D** | Open today's daily note |
| **Ctrl+Alt+T** | Insert a timestamp (your existing Timestamper hotkey) |

## Hotkeys (Super Productivity — work from any app)
| Keys | Does |
|---|---|
| **Ctrl+Alt+Shift+A** | Add a new SP task |
| **Ctrl+Alt+Shift+Space** | Start/stop tracking the last task |
| **Ctrl+Alt+Shift+X** | Show/hide Super Productivity |

## Daily rhythm
1. **Morning:** Obsidian opens on the Command Center. Look at 🚦 Deliverables and 💵 Receivables. In SP, drag today's tasks into **Today**.
2. **Working:** start a timer (SP or **Ctrl+Alt+G**). Jot what you did with **Ctrl+Alt+O** in the project note.
3. **New work:** type a checkbox in the project note → **Ctrl+Alt+S**.
4. **Done:** tick it in either app — FlowTask mirrors it.
5. **Evening:** SP → *Finish day*. The Work Log in today's daily note is already filled in.

## Payment lines
`- [ ] Deposit (50%) [amount:: 1500] 📅 2026-11-01 #payment` — add `[invoiced:: 2026-10-25]` when you send the invoice; tick the box when the money arrives.

## Claude sessions (automatic)
- **The rule:** one **Claude Project** per **project note**. The project note's `claude_project` property holds the Claude Project's exact name; the client comes along through the project note. (A client note may also carry `claude_project` for client-wide work.)
- Every chat in that Claude Project gets a **session note** in `70 Sessions` (summary, decisions, next steps, your prompts) and a **journal** in `70 Sessions/Journals` (every prompt, reply and tool call, copied as it happens — cloud sessions keep no transcript, the journal replaces it).
- Files Claude gives you are copied to `50 Reference/<Client>/Assets` with a wrapper note.
- The session's working time becomes one SP task “🤖 Claude session — …” (so it lands in the daily Work Log), and a line is added to the project's Ops Log.
- Next steps you agree to become checkboxes in the project note **and** SP tasks.
- Say **“log this session”** any time; Claude also logs at milestones. Obsidian must be open for SP actions to run (they wait otherwise).
- Plumbing: `90 System/Exchange` (registry.json = what Claude reads; commands/ = what Claude asks SP to do; results/ = answers).

## 🆘 If Claude crashes (or a session says it can't reach the vault)
Nothing is lost: sessions live in Anthropic's cloud; the vault and SP are on this PC. Only the session's link to the PC breaks.
1. **Restart Claude Desktop** (right-click its tray icon → Quit, then start it again) and keep the PC awake — sessions reach the PC only while the app is open.
2. **Reopen the session in Claude Desktop** and send any message (e.g. “log this session”).
3. If Claude asks for access to your vault folder, **click Allow**. Each new session asks once.
4. Still no access? In the session, click **+** under the message box → **Add folder** → choose your vault folder.
5. **Open Obsidian and Super Productivity.** The log is written to the vault without them; SP actions (time, tasks) wait in `90 System/Exchange/commands` and run once both are open.
- If a session had to log while the link was down, the log waits in the Claude Project (`claude/vault-inbox/`). The next session in that Claude Project that can reach the vault files it (“import the vault inbox”).

## Local AI (free, on this PC — optional)
- **Smart Connections** panel = related notes for whatever is open; **Smart Lookup** = “have I solved this before?”.
- **Copilot + Ollama** = questions about the vault and the five SPO commands (hotkeys above). Keep its model picker on the Ollama model.
- **Briefs** in `90 System/Briefs` (one per project + Weekly Digest) are plain-text summaries written by SP+Obsidian Bridge for Copilot and Claude. Don't edit them.
- **Before a Claude session:** open the project's brief → Ctrl+Alt+Shift+H → paste the block at the top of your first message.

## Websites (WordPress + Novamira — optional)
- One Novamira connector per WordPress site, named `novamira-<site>`; the project note records it in `novamira_server`.
- Novamira Pro's memory is the site's own development log; Claude copies it into `50 Reference/<Client>/Novamira memory` at the start of each session and at every log.
- Master prompts: `90 System/Novamira`.
