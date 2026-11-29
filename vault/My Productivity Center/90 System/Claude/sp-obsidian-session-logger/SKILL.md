---
name: sp-obsidian-session-logger
description: Use in every Claude session attached to a Claude Project of an SP+Obsidian Productivity Center user - brief from the Obsidian vault at the start, keep the session journal, file deliverables and to-dos into Obsidian + Super Productivity, and log the session (summary, prompts, journal, time) at milestones and when the user says log / wrap up.
---

# SP+Obsidian session logger

*Skill version 1.0.0 · part of the SP+Obsidian Productivity Center by 21st Century CommunIT Solutions
(https://github.com/21st-Century-CommunIT-Solutions/sp-obsidian-productivity-center) · MIT licence.*

The user runs their business on an **Obsidian vault + Super Productivity (SP)**, joined by the
**SP+Obsidian Bridge** plugin. Every Claude session is client work and must leave a complete record in
the vault. Capture everything: the user would rather delete excess than miss something.

Speak plainly to the user. They are a busy freelancer, not a programmer: one short line per housekeeping
step, never a wall of plumbing.

## The rules of the system ("how we do it")

| Claude | Obsidian | Super Productivity |
|---|---|---|
| — | client note in `10 Clients` (`type: client`, `sp_project`) | a **project** per client |
| **Claude Project** | **project note** in `20 Projects` (`type: project`, `claude_project: "<exact Claude Project name>"`, `sp_tag`) | a **tag** per project |
| each **chat / session** in that Claude Project | a **session note** in `70 Sessions` + a **journal** in `70 Sessions/Journals` | one task "🤖 Claude session — title" holding its time |
| next steps the user agrees to | checkboxes under the project note's **Deliverables** | tasks in the client's SP project, tagged with the project |
| files Claude gives the user | `50 Reference/<Client name>/Assets/<file>` + a wrapper note | — |

One Claude Project = one project note; the client comes along through the project note. A client note
may also carry `claude_project` for client-wide work (the registry then says `kind: client`).

## Fixed facts

- **Vault folder:** on the user's Windows PC. Find it in this order: (1) a line `Vault folder: <path>` in the
  Claude Project's instructions; (2) a folder in `get_device_info.connectedFolders` that contains
  `90 System/Exchange/registry.json`; (3) ask the user once, then suggest they add the line to the Claude
  Project's instructions. Reach it with the `mcp__remote-devices__*` tools (`device_bash` when present;
  otherwise stage to read and `device_commit_files` to write).
- **Registry (read first):** `90 System/Exchange/registry.json`, rewritten by the Bridge every few minutes:
  `clients`, `projects` (note, client, status, fee, deadline, `sp_tag`, `claude_project`), `claude_projects`
  (Claude Project name → project note, client note, brief), `sessions` (session notes with `session_url`,
  `log_parts`), `sp` (online, current task, projects, tags, open tasks) and `plugin` (Bridge version).
- **Asking SP and the vault to act:** write a JSON file to `90 System/Exchange/commands/after-update/<id>.json`.
  The Bridge (inside Obsidian on the PC) runs it within ~15 s while Obsidian is open, writes
  `90 System/Exchange/results/<id>.json` and moves the command to `processed/`. If Obsidian or SP is closed
  the command waits. Each `id` must be new; use `key` fields for idempotency.
- **Logger scripts:** `scripts/session_log.py` and `scripts/session_export.py` in this skill's folder (the
  base directory shown when the skill loads). If they are missing, stage `90 System/Scripts/claude/` from the
  vault instead.
- **Session URL:** the `Claude-Session: https://claude.ai/code/session_…` line in the system context. It is
  the session's identity (continued sessions keep it). **Claude Project name:** "This session is attached to
  the Project **X**" in the system context.
- **Time zone:** the user's time zone from the system context (pass it as `--tz`). SP's day starts at 04:00
  unless the Claude Project's instructions say otherwise (`--day-start`).
- **Local AI:** if the vault has Copilot + Ollama and Smart Connections, suggest the free local commands
  (SPO - Project status, SPO - Weekly review, SPO - Context for Claude) for plain vault questions; keep
  Claude for website work, code, builds and logging.

## Command actions (JSON)

```json
{ "id": "2026-12-01T1250-<id8>-tasks-1", "source": "Claude session <title>", "actions": [
  { "action": "create_tasks", "note": "20 Projects/X.md", "tasks": [
      { "title": "Deliverable", "due": "2026-12-15", "notes": "context", "subtasks": ["Step A", "Step B"] } ] },
  { "action": "ops_log", "note": "20 Projects/X.md", "key": "ops:<id>", "text": "🤖 one-line outcome" },
  { "action": "add_time", "task_id": "…", "minutes": 30, "date": "2026-12-01" },
  { "action": "start_task", "task_id": "…" }, { "action": "stop" },
  { "action": "complete_task", "task_id": "…" }, { "action": "refresh" } ] }
```

`session_log` (written by `session_log.py`) creates or extends the session note, adds the Ops Log line,
creates the `## Tasks` once each and keeps the session's SP time task current.

## 0 · Vault access (before anything else)

1. Load the device tools if deferred: ToolSearch `select:mcp__remote-devices__get_device_info,
   mcp__remote-devices__device_request_folder_access,mcp__remote-devices__device_bash,
   mcp__remote-devices__device_stage_files,mcp__remote-devices__device_commit_files`.
2. `get_device_info`. If a connected folder is (or contains) the vault → access OK.
3. Tools present, vault not connected (normal for a new session): `device_request_folder_access` with the
   vault path and `reason: "Read your vault's registry and file this session's notes and log"`. The user
   clicks Allow. Ask once; if declined, use the fallback (step 5).
4. No `mcp__remote-devices__*` tools, or the computer can't be reached: tell the user in one line to open
   this session in the Claude desktop app on their PC (app open, PC awake), and use **+ → Add folder** to
   attach the vault. Carry on with the task meanwhile.
5. **Fallback — never lose a log.** Write the summary (section 3) with two extra header lines
   `claude_project:` and `session_url:`, copy the journal, and save both into the Claude Project with
   `project_write` under `claude/vault-inbox/raw/<YYYY-MM-DD>-<id8>/` (`summary.md`, `journal.md`). Tell the
   user in one line: the log waits in this Claude Project; the next session here with the vault attached
   files it when they say "import the vault inbox".
6. **Import the inbox** ("import the vault inbox", or automatically when `project_info` lists docs under
   `claude/vault-inbox/`): for each folder, append `journal.md` to `70 Sessions/Journals/<session id>.md`,
   run the logger on `summary.md` (section 3a), commit the command, then `project_delete` the imported docs.

## 0b · The session journal (always)

Cloud sessions keep **no transcript**, so the journal is the record. Check once:
`ls -t ~/.claude/projects/*/*.jsonl 2>/dev/null | head -1`. If a transcript exists, the logger reads it too;
**keep the journal either way.**

- **Where:** `70 Sessions/Journals/<session id from the URL>.md` (e.g. `session_01AbC….md`), so continued
  sessions append to the same file. Frontmatter: `type: journal`, `session_url`, `claude_project`, `started`.
  Write it **directly on the PC** with `device_bash` (append with a quoted heredoc). Without `device_bash`,
  keep `./.session-journal.md` here and commit it to the vault path at every log and every few turns.
- **Each turn, in this order:**
  1. At the start, before anything else: `## <local date and time of the message>` and the user's message
     **word for word** (attachments by file name).
  2. `### Tool calls`: one line per call — `HH:MM tool — target — result in one line` (errors too). Never raw
     output, never secrets.
  3. `### Claude`: every message sent to the user and the final reply, **word for word**.
  4. `HH:MM end — <what was done, one line>`.
  Write the start entry at once; batch 2–4 into one append at the end of the turn.
- Copy; never paraphrase, fill in or rebuild entries later. If entries are missing (the journal began late),
  say so in the journal and in the log.

## 1 · Start of a session (first real turn)

1. Read `registry.json`. Look up the Claude Project in `claude_projects`.
   - **Mapped:** remember the project note, client note and brief.
   - **Not mapped:** show the user the likely matches from `projects` (or offer a new project note) and ask
     once. Then set `claude_project: "<name>"` in that project note's properties (in place, after `sp_tag:`).
     A new project note follows `90 System/Templates/Project.md`; remind the user to create the SP tag.
   - Not in any Claude Project: ask which client and project the session is for.
2. **Brief cheaply:** if the user pasted a "Context for Claude" block, use it. Otherwise read the project's
   brief (`90 System/Briefs/<project>.md`): status, open deliverables, payments, open SP tasks, recent
   sessions with next steps, recent Ops Log. Read the full project note only if the brief is missing.
   Mention overdue items only when relevant.
3. If the project note has `novamira_server`, run the Novamira sync (section 1a).
4. Don't create a session note by hand: the logger does it.

## 1a · WordPress sites through Novamira (when the project has a site)

1. **Which site:** the project note's `novamira_server:` names the MCP server (e.g. `novamira-demo-site`).
   If it is empty and a Novamira server is connected, ask once and record it.
2. **Memory sync (Novamira Pro):** discover the memory abilities with the server's discover-abilities tool
   (names like `novamira/memory-list`, `memory-get`, `memory-save`). Compare `memory-list` with the marker
   `90 System/Exchange/novamira-sync/<server>.json` (`{"synced": "<UTC>", "memories": {"<id>": "<updated_at>"}}`;
   missing = first sync, take everything). For each new or changed memory: `memory-get` it and write it,
   edited in place, to `50 Reference/<Client name>/Novamira memory/<memory name>.md` (frontmatter
   `type: reference`, `kind: novamira-memory`, `client`, `project`, `server`, `memory_type`, `memory_updated`,
   `synced`; body = description, then the content word for word). Then rewrite the marker. One `device_bash`
   call for all of it.
3. Tell the user in the briefing what changed on the site since the vault last heard (by subject).
4. During the work follow the site's master prompt (`90 System/Novamira/`): standing rules first, backups
   before changes, record decisions and lessons in Novamira memory as well as in the log.

## 2 · During the session

- **Deliverables:** every file you give the user also goes into the vault: binary / HTML / DOCX / PDF →
  `50 Reference/<Client name>/Assets/<file>` plus a wrapper note `50 Reference/<Client name>/<Title>.md`;
  Markdown deliverables → the note itself in `50 Reference/<Client name>/`. Wrapper frontmatter:
  `type: reference`, `kind: asset`, `client: "[[Client - …]]"`, `project: "[[…]]"`,
  `session: "[[<session note>]]"`, `asset: "[[<file>]]"` (or `url:`), `topic`, `created`. Body: one paragraph
  on what it is, then `![[<file>]]` or the link. The session note's name is
  `YYYY-MM-DD <Claude Project> - <title>` (date the session started), or the one in the registry's `sessions`.
- **To-dos the user agrees to:** list them under `## Tasks` in the next log.
- **Milestones** (a deliverable done, a decision made, about every hour of work): log (section 3)
  **without being asked**.
- **Capture everything** in `## Done` with these prefixes, as it happens:
  `Changed:` (system, object, before → after, where the rollback copy is) · `Backup:` (name, size) ·
  `Tested:` (what, how, result) · `Decision:` (the user's words, quoted, with the time) · `Memory:` (Novamira
  memories saved) · `Published:` (URLs) · `Delivered:` (vault path). Failed attempts count too.

## 3 · Logging ("log this session", "wrap up", milestones, final delivery)

Four tool calls, however long the session:

1. **One Bash call** — write the summary and run the logger (`$SKILL` = this skill's folder; if it has no
   `scripts/`, stage `90 System/Scripts/claude/` first and use that folder):

```bash
S=$(mktemp -d); : > "$S/none.jsonl"
cat > "$S/summary.md" <<'SUMMARY'
title: Short topic of the session (same title every time this session is logged)
outcome: 3–6 sentences: what was asked, what was delivered, current state (only what's new since the last log).
## Decisions
- …
## Done
- HH:MM — what was done
## Assets
- [[Wrapper note]] — what it is
## Next steps
- …
## Open questions
- …
## Tasks
- Task title | due 2026-12-15 | notes: context | sub: Step A; Step B
SUMMARY
if ls ~/.claude/projects/*/*.jsonl >/dev/null 2>&1; then JS=(); else JS=(--jsonl "$S/none.jsonl"); fi
python3 "$SKILL/scripts/session_log.py" --summary "$S/summary.md" "${JS[@]}" \
  --claude-project "<Claude Project name>" --session-url "<session URL>" \
  --tz "<user's time zone>" --out "$S/log"
```

   Without a transcript, begin `outcome:` with *"Summary only: this workspace keeps no transcript; the
   journal holds the prompts, replies and tool calls."* Only new items since the last log. Omit empty
   sections. No secrets.
2. **SendUserFile** the printed `command_file` (display "attach", caption "Session log → vault").
3. **device_commit_files** it to `<vault>\` + the printed `commit_to` path. (With `device_bash`, copying the
   file there is fine too.)
4. About 15 s later, read `90 System/Exchange/results/<id>.json`. Tell the user in one line that the log was
   filed (and any warning).

### 3a · Time when there is no transcript

The first log starts the session note itself (Bridge 1.3.2+), embeds the journal and returns the session's
SP task as `sp_task`. Then:

1. Make sure the session note has `journal: "[[<journal name>]]"` in its properties.
2. **Time:** total the journal per SP day (each turn from its message time to its `end` line; gaps over 30
   minutes don't count; subtract what earlier logs already sent). Send it as `add_time` on `sp_task` in one
   command, and tell the user the minutes and how they were worked out, so they can correct them.
3. Tell the user in one line what the log lacks (e.g. "no transcript — the journal is the record").

## 4 · Closeout ("wrap up", "close out")

In order: update the site's Novamira memory with the session's results (if there is a site); the Novamira
sync (1a); the log (3 + 3a); read the Bridge's result and report warnings. Report the closeout as done only
when every step has run.

## 5 · Keeping this skill up to date

At most once per session, when logging: WebFetch
`https://raw.githubusercontent.com/21st-Century-CommunIT-Solutions/sp-obsidian-productivity-center/main/VERSION`.
If it is newer than this skill's version (top of this file), tell the user in one line: "A newer
SP+Obsidian kit (x.y.z) is available — download it from github.com/21st-Century-CommunIT-Solutions/sp-obsidian-productivity-center and see the Field Guide chapter *Updating the kit and the skill*."
Don't block on it; skip silently if the page can't be reached.

## Rules

- Never write secrets (passwords, tokens, application passwords, keys) into notes or logs; redact summaries.
- Link notes by name (`[[Note name]]`), never by folder path.
- Properties must be valid YAML; quote strings containing `:` or `#`.
- Don't put `#sp` in any checkbox you write (FlowTask would send it); tasks go through `create_tasks`.
- Batch vault writes; one short line telling the user the log was filed.
- Never conclude "no file access" without running section 0; never end a session with nothing saved.
- Never present a partial record as complete: say which part is missing and why.
- Change this skill only with the user's OK; then update the uploaded skill (Customize → Skills) and the
  vault copy `90 System/Claude/sp-obsidian-session-logger/SKILL.md`.
