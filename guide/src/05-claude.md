# Part 5 · Set up Claude

## Claude Desktop in five minutes {#claude-tour}

| Word | What it means in Claude |
|---|---|
| **Chat / session** | One conversation. In this system, **one chat = one work session** on one project. |
| **Claude Project** | A folder of chats that share instructions and documents. In this system, **one Claude Project = one project note** in your vault. |
| **Project instructions** | Text Claude reads at the start of every chat in that Claude Project. You'll paste a short template there. |
| **Skill** | A set of instructions Claude loads when a task matches it. The **sp-obsidian-session-logger** skill teaches Claude how to brief from your vault and log every session. |
| **Connector** | A link from Claude to another service, e.g. a WordPress site through Novamira ({{ref:novamira-connect}}). |
| **Connected folder** | A folder on your PC that a session may read and write. You approve it once per session. |

> [!info] Why there's a "journal"
> Claude's sessions run in the cloud and **don't keep a transcript file** you can export. So the skill keeps a **journal**: it copies
> each of your prompts word for word, a one-line note of every action it takes, and its replies, into
> `70 Sessions/Journals/<session id>.md` on your PC **as it goes**. That journal is the complete record, and it's also how the
> session's working time is worked out.

## Upload the session-logger skill {#skill}

1. In the kit folder, find `skill/sp-obsidian-session-logger.zip`. **Don't unzip it**; Claude wants the ZIP.
2. In Claude Desktop: **Customize › Skills** (left sidebar) › **+** › **Create skill** › **Upload a skill** › choose the ZIP.
3. Make sure the new skill **sp-obsidian-session-logger** is switched **on**.

> [!check] Check
> The skill appears in **Customize › Skills** with the description *"Use in every Claude session attached to a Claude Project of an SP+Obsidian Productivity Center user…"*.

> [!warning] If upload fails
> - *Code execution* must be on (**Settings › Capabilities**).
> - Upload the ZIP exactly as it came: inside it is a folder `sp-obsidian-session-logger` with `SKILL.md` and `scripts/`.

## Create a Claude Project for each project note {#claude-projects}

Start with the worked example:

1. In Claude: **Projects › New project**. Name it **Website build**, exactly like the project note's `claude_project` property.
2. Open the Claude Project › **Instructions** › paste this, with **your** vault folder:

```text
This Claude Project is the project "Website build" (client: Demo Client) in my SP+Obsidian Productivity Center.
Vault folder: C:\Users\<you>\Documents\My Productivity Center
Follow the sp-obsidian-session-logger skill in every chat: brief from the vault at the start, keep the session journal,
file every deliverable into the vault, and log the session at milestones and when I say "log" or "wrap up".
```

3. For a **website** project, add the **Master Prompt — WordPress + Novamira Pro** below it ({{ref:master-prompt}}).

> [!tip] The template lives in your vault
> `90 System/Claude/Claude Project instructions - template.md` has this text, ready to copy for each new project.

**For every real project from now on:**

1. Create the project note in Obsidian (**Ctrl+Alt+Shift+P**). One question asks for the *Claude Project* name; type it exactly.
2. Create the Claude Project with that **same name** and paste the instructions template.
3. Create the SP tag the project note names.

## Your first logged session {#first-session}

1. Make sure **Obsidian** and **Super Productivity** are open.
2. In Claude, open the **Website build** Claude Project and start a **new chat**. Type:

```text
Brief me on this project.
```

3. Claude asks for access to your vault folder. A prompt appears in Claude Desktop: click **Allow**.
   *(No prompt? Click **+** under the message box › **Add folder** › choose your vault folder.)*
4. Claude reads your vault and replies with a short briefing: status, open deliverables, payments due, last session's next steps.
5. Ask for something small, e.g. `Draft a one-paragraph welcome email for Dana.`
6. Then type:

```text
Log this session.
```

7. Within about 15 seconds (while Obsidian is open), these appear:
    - a **session note** in `70 Sessions`, named `<date> Website build - <title>`, with the outcome, decisions, what was done and next steps;
    - the **journal** embedded in that note, with your prompts word for word;
    - a line in the project's **🛠 Ops Log**;
    - an SP task **🤖 Claude session — &lt;title&gt;** in Demo-Client / website-build, holding the minutes worked.

> [!check] Check
> Open **00 Command Center**: the session shows under recent sessions, and today's **Work Log** includes the Claude session's minutes.

## How logging works day to day {#logging}

- **Claude logs by itself** at milestones (a deliverable done, a decision made, roughly every hour of work), and whenever you say
  **"log this session"** or **"wrap up"**. Each log adds only what's new, as *Part 2, Part 3…* of the same session note.
- **Files Claude gives you** (a report, a PDF, a spreadsheet) are also copied to `50 Reference/<Client>/Assets` with a short note linking them to the project and session.
- **Next steps you agree to** go under *Tasks* in the log; they become checkboxes in the project note **and** SP tasks.
- **Time:** worked out from the journal's message times (gaps over 30 minutes don't count). Claude tells you the minutes so you can correct them in SP.
- **Continuing later:** reopen the same chat and keep going. Claude finds the session note by the chat's address and keeps adding to it.

| You say | Claude does |
|---|---|
| "Brief me on this project." | Reads the brief, registry and (for websites) the site's memory; summarises |
| "Log this session." | Files the session note, journal, Ops Log line, tasks and time |
| "Wrap up." | Updates the site's memory (websites), syncs it, logs, and reports anything missing |
| "Import the vault inbox." | Files logs that were saved while the PC couldn't be reached |

## When the link to your PC breaks {#link-broken}

Nothing is lost: chats live in Anthropic's cloud; your vault and SP are on your PC. Only the session's link to the PC breaks.

1. **Restart Claude Desktop** (right-click its tray icon › **Quit**, then start it again). Keep the PC awake.
2. **Reopen the chat** and send any message, e.g. `log this session`.
3. If Claude asks for access to your vault folder, click **Allow**. Still nothing? **+ › Add folder** › your vault folder.
4. **Open Obsidian and Super Productivity.** SP actions wait in `90 System/Exchange/commands` until both are open.

> [!info] The vault inbox
> If a session must log while it can't reach your PC (say you're on your phone), Claude saves the log inside the **Claude Project**
> (`claude/vault-inbox/`). Next time you're at your PC, open a new chat in that Claude Project and say **"import the vault inbox"**.
