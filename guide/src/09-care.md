# Part 9 · Keep it safe and current

## Backups and version history {#backups}

| Layer | What it covers | How often |
|---|---|---|
| SP automatic backups | All SP data (tasks, projects, tags, time) | Automatic, up to 30 files ({{ref:sp-settings}}) |
| **Backup-Vault.ps1** | A ZIP of the whole vault + a ZIP of SP's backups, into a *Vault Backups* folder next to your vault; keeps 30 days | Daily, scheduled once |
| Obsidian **File recovery** (built in) | Snapshots of each note as you edit | Every few minutes |
| *Optional:* **Git** version history | Every change to every note, forever, on your PC | Daily snapshot |

**Set up the daily backup (once)**

1. Click **Start**, type `PowerShell`, press **Enter**. Paste (with **your** vault folder):

```powershell
cd "C:\Users\<you>\Documents\My Productivity Center\90 System\Scripts"
powershell -ExecutionPolicy Bypass -File .\Backup-Vault.ps1 -Install
```

2. That schedules a backup every day at 6 PM (it runs at the next start-up if the PC was off) and makes one backup now.
   For another time add `-At 21:30`.
3. Check the folder **Vault Backups** next to your vault: a `vault-….zip`, a `superproductivity-….zip` and `backup-log.txt`.

> [!danger] A backup on the same disk isn't enough
> Once a week, copy the newest ZIPs to an external drive or a cloud folder.

**Optional: full version history with Git** (needs Git for Windows):

```powershell
powershell -ExecutionPolicy Bypass -File .\Init-VaultGit.ps1
```

This keeps a private history **on your PC only** and schedules a daily snapshot. `Snapshot-Vault.ps1` takes one by hand.
Never push this history to GitHub: it's your client records.

**Restoring**

- **One note, recent mistake:** open the note › **⋮** (top right) › **Open version history** › pick a snapshot › **Restore**.
- **One note, older:** open the newest `vault-….zip`, find the note, drag it into the vault.
- **Whole vault:** quit Obsidian, rename the vault folder (add `-broken`), make an empty folder with the original name, extract the ZIP into it, reopen Obsidian.
- **Super Productivity:** SP **Settings › Sync & Backup › Import/Export › Browse backups** › pick one › **Restore**. After reinstalling SP, turn the REST API on again and paste the new token into FlowTask.

## Updating the kit and the skill {#updating}

New versions are published on [the kit's GitHub page](https://github.com/21st-Century-CommunIT-Solutions/sp-obsidian-productivity-center): the file `VERSION` shows the current version and `CHANGELOG.md` what changed. To be told about new versions, sign in to GitHub and click **Watch › Custom › Releases** on that page.
Claude also checks once per session while logging and tells you in one line when a newer kit exists.

**To update:**

1. [Download the kit (ZIP)](https://github.com/21st-Century-CommunIT-Solutions/sp-obsidian-productivity-center/archive/refs/heads/main.zip) again and extract it somewhere temporary (**not** over your vault).
2. Read `CHANGELOG.md`: it lists what changed and anything to do by hand.
3. **The Bridge plugin:** quit Obsidian; copy `main.js`, `manifest.json`, `styles.css` from the new
   `vault/My Productivity Center/.obsidian/plugins/sp-obsidian-bridge/` over the same files in **your** vault's
   `.obsidian/plugins/sp-obsidian-bridge/` (keep your `data.json`). Start Obsidian.
4. **The skill:** in Claude, **Customize › Skills** › open *sp-obsidian-session-logger* › **…** › **Delete**, then upload the new
   `skill/sp-obsidian-session-logger.zip` ({{ref:skill}}). Also copy the new skill folder over
   `90 System/Claude/sp-obsidian-session-logger` in your vault.
5. **Templates, dashboards, prompts:** copy only the files the changelog names. Your own notes are never touched.

> [!tip] Changing the skill yourself
> If you want Claude to log differently, ask Claude to change the skill. Claude shows you the change first; when you agree, it gives
> you a card to save in Customize › Skills, and updates the vault copy.

## Troubleshooting {#troubleshooting}

Start with **Ctrl+P › SP+Obsidian Bridge: Run setup check**; it diagnoses most problems.

| Symptom | Likely cause | Fix |
|---|---|---|
| Status bar **○ SP offline** | SP isn't running, or the REST API is off | Start SP; **Settings › General › Misc**: *Enable local REST API* on. |
| Status bar **⚠ SP token** | Token missing, mistyped or regenerated | Copy it again from SP and paste into FlowTask's settings. |
| Dashboard shows code or "JavaScript queries are disabled" | Dataview JS off | **Settings › Dataview › Enable JavaScript queries**. |
| Board or table is blank | Bases off, or Obsidian older than 1.14 | Turn on the Bases core plugin; update Obsidian. |
| New note shows `<% tp.file.title %>` | Templater's *Trigger on new file creation* is off | Turn it on, then **Templater: Replace templates in the active file**. |
| **Ctrl+Alt+S**: "no unchecked, unsent checkbox lines" | Cursor not on an unticked checkbox, or it was already sent | Put the cursor on (or select) unticked deliverable lines. |
| Task went to the **Inbox** with a warning | The client's `sp_project` doesn't match an SP project | Create the SP project with that exact name, or fix the property; drag the task to the project in SP. |
| Ticking in SP doesn't tick in Obsidian | Obsidian closed, or FlowTask paused | Open Obsidian; run **FlowTask: Refresh tasks**. |
| Work Log empty | Nothing tracked that day, SP closed, or auto-log off | **Ctrl+Alt+W**; check the Bridge settings. |
| Work after midnight shows on the previous day | By design (SP's day starts at 04:00) | Change *Start time of the next day* in SP if you prefer. |
| Claude says it **can't reach your computer** | Claude Desktop closed, PC asleep, or the folder isn't connected | {{ref:link-broken}}. |
| Claude doesn't brief or log | Skill off, or the Claude Project has no instructions | **Customize › Skills**: skill on; paste the instructions template; say "use the sp-obsidian-session-logger skill". |
| Log filed but no SP time task | SP was closed | Open SP; the request waits and runs. Check `90 System/Exchange/results`. |
| Session filed under the wrong project | The Claude Project's name doesn't match any `claude_project` | Make the names identical (spelling and capitals), then say "log this session" again. |
| Novamira connector fails | Signed out, plugin updated, or security plugin blocking `/wp-json/mcp/` | Reconnect in **Settings › Connectors**; allow the Novamira routes in your security plugin. |
| PowerShell: "running scripts is disabled" | Windows execution policy | Use `powershell -ExecutionPolicy Bypass -File …` exactly as shown. |
