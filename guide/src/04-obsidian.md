# Part 4 · Set up Obsidian

## Unpack the starter kit and open the vault {#vault}

1. Download the kit: [**Download the kit (ZIP)**](https://github.com/21st-Century-CommunIT-Solutions/sp-obsidian-productivity-center/archive/refs/heads/main.zip). (Or open [the kit's GitHub page](https://github.com/21st-Century-CommunIT-Solutions/sp-obsidian-productivity-center), click the green **Code** button › **Download ZIP**.)
2. Right-click the ZIP › **Extract All…** › **Extract**. You get a folder **sp-obsidian-productivity-center-main** containing:

| Folder / file | What it is |
|---|---|
| `vault/My Productivity Center` | Your new Obsidian vault (dashboards, templates, plugin, prompts, the worked example) |
| `skill/sp-obsidian-session-logger.zip` | The Claude skill, ready to upload ({{ref:skill}}) |
| `guide/` | This guide (HTML) |
| `README.md`, `LICENSE`, `VERSION`, `CHANGELOG.md` | About the kit |

3. **Move** the `My Productivity Center` folder to where you want to keep your business records for good, for example
   `C:\Users\<you>\Documents\My Productivity Center`. This is **your vault folder**. Rename it if you like (e.g. *Acme Consulting*).

> [!warning] Pick the place now
> Claude, the backup script and your Claude Project instructions all refer to this folder. Moving it later is possible but means updating those.
> Avoid putting it inside OneDrive/Dropbox "online-only" folders: files must really be on the PC.

4. In Obsidian's welcome screen click **Open folder as vault** › choose your vault folder › **Select Folder**.
5. Obsidian asks *"Do you trust the author of this vault?"* › **Trust author and enable plugins**. (The author is you; this lets the included plugin run.)

> [!check] Check
> The vault opens on **Command Center**. Red error boxes are expected until the plugins are installed in the next chapter.

## Install the community plugins {#plugins}

1. **Settings › Community plugins**. If you see **Turn on community plugins**, click it.
2. Click **Browse** and install + enable each of these (search by name, check the author):

| Plugin | Author | Needed? | What it does here |
|---|---|---|---|
| **Dataview** | Michael Brenan | Required | Draws the dashboards |
| **Templater** | SilentVoid | Required | New client / project / meeting notes that ask you a few questions |
| **Tasks** | Clare Macrae and Ilyas Landikov | Required | Due dates and done dates on checkboxes and payment lines |
| **FlowTask For Super Productivity** | Gilberto Olimpio Jr. | Required | Keeps checkboxes and SP tasks in sync both ways |
| **Homepage** | novov | Recommended | Opens the Command Center when Obsidian starts |
| **Calendar** | Liam Cain | Optional | A month calendar in the sidebar |

   Direct links (open in Obsidian): [Dataview](https://community.obsidian.md/plugins/dataview) ·
   [Templater](https://community.obsidian.md/plugins/templater-obsidian) · [Tasks](https://community.obsidian.md/plugins/obsidian-tasks-plugin) ·
   [FlowTask](https://community.obsidian.md/plugins/flowtask-super-productivity) · [Homepage](https://community.obsidian.md/plugins/homepage) ·
   [Calendar](https://community.obsidian.md/plugins/calendar)

3. Back under **Installed plugins**, make sure these toggles are **on**: Dataview, Templater, Tasks, FlowTask For Super Productivity,
   Homepage, and **SP+Obsidian Bridge** (it's already in the vault; it isn't in *Browse* because it ships with the kit).
4. Press **Ctrl+R** (or close and reopen Obsidian) so every plugin loads its pre-filled settings.

> [!check] Check
> Bottom-right of the window: **○ SP offline** or **⚠ SP token**. That means the Bridge is running but not connected yet (fixed in {{ref:setup-check}}).
> The Command Center now shows coloured cards instead of red errors.

## Check the settings {#obs-settings}

Most settings come pre-filled in the vault. Open each and confirm:

| Where | Setting | Value |
|---|---|---|
| Settings › Core plugins | Properties view, Bases, Daily notes | On |
| Settings › Core plugins | Templates | Off (Templater replaces it) |
| Settings › Daily notes | Date format · New file location · Template | `YYYY-MM-DD` · `30 Daily` · `90 System/Templates/Daily` |
| Settings › Files and links | Default location for new attachments | `90 System/Attachments` |
| Settings › Appearance › CSS snippets | `spo-command-center` | On (click the refresh icon if it isn't listed) |
| Settings › Dataview | Enable JavaScript queries | On |
| Settings › Tasks | Set done date on every completed task | On |
| Settings › Homepage | Homepage | `00 Command Center/Command Center`, open on startup |

**Templater — one switch you must turn on by hand** (Templater keeps it per PC):

1. **Settings › Templater**. *Template folder location* should read `90 System/Templates`.
2. Under **File creation**, switch on **Trigger Templater on new file creation** and confirm the warning.
3. *Folder templates* should list `10 Clients → Client`, `20 Projects → Project`, `40 Meetings → Meeting`.

**FlowTask** (Settings › FlowTask For Super Productivity):

| Setting | Value |
|---|---|
| Base URL | `http://127.0.0.1:3876` |
| Access token | paste in {{ref:setup-check}} |
| Refresh interval | 10 seconds |
| Import tag | `sp` |
| File fallback | Off |

> [!warning] FlowTask's automatic rules
> - Any checkbox containing `#sp` is sent to SP automatically. Don't type `#sp` in examples or reference notes.
> - Indented checkboxes under a checkbox that's already been sent become its **subtasks** automatically.

**SP+Obsidian Bridge** (Settings › SP+Obsidian Bridge): leave the defaults. *Use the access token saved in FlowTask* = On,
*Write the Work Log automatically* = On (every 15 minutes), *Claude exchange* = On, *Sessions folder* = `70 Sessions`.

## Hotkeys {#hotkeys}

The vault comes with these keys set. Change any in **Settings › Hotkeys** (search the command, click ✕, then **+**, press new keys).

| Keys | Does |
|---|---|
| **Ctrl+Alt+S** | Send the checkbox line(s) under the cursor to SP, under this note's client project and project tag |
| **Ctrl+Alt+G** | Start tracking the task on this line (or pick one of this note's tasks) |
| **Ctrl+Alt+P** | Stop tracking |
| **Ctrl+Alt+O** | Add a timestamped Ops Log entry to this note |
| **Ctrl+Alt+W** | Update today's Work Log now |
| **Ctrl+Alt+B** | Refresh the project briefs and Weekly Digest |
| **Ctrl+Alt+Q** | FlowTask quick capture |
| **Ctrl+Alt+F** | FlowTask task panel |
| **Ctrl+Alt+R** | Show/hide the right sidebar |
| **Ctrl+Alt+M** | New note from any template |
| **Ctrl+Alt+Shift+P / C / M / R** | New Project / Client / Meeting / Reference note |
| **Ctrl+Alt+4** | Insert a payment line |
| **Ctrl+Alt+H** | Open the Command Center |
| **Ctrl+Alt+D** | Open today's daily note |
| **Ctrl+Alt+Shift+S / W / T / O / H** | Copilot commands ({{ref:local-ai}}) |

> [!tip] Dock the Focus Panel
> Open **00 Command Center › Focus Panel**, then drag its tab into the right sidebar. It shows what SP is tracking and today's deadlines while you work.

## Paste the token and run the setup check {#setup-check}

1. Make sure Super Productivity is running with **Enable local REST API** on.
2. In Obsidian: **Settings › FlowTask For Super Productivity** › paste the token from Notepad into **Access token** › **Test connection**.
3. Within 20 seconds the status bar changes to **⏸ SP idle**.
4. Press **Ctrl+P**, type `setup check`, choose **SP+Obsidian Bridge: Run setup check**. A note **00 Command Center/Setup Check** opens.
5. Fix every ❌. It's usually an SP project or tag you haven't created yet, or a spelling difference. Run the check again until everything is ✅.

> [!check] A healthy setup check
> ✅ Dataview, JavaScript queries, Templater, FlowTask · ✅ Local REST API reachable · ✅ Access token accepted · ✅ next to `Demo-Client` and `website-build`.

## A 10-minute round-trip test {#roundtrip}

Do this once with the worked example; it exercises every link in the chain.

1. Open **20 Projects › Website build**. Put the cursor on `- [ ] Agree the sitemap and page list 📅 …` and press **Ctrl+Alt+S**.
   A notice says *sent 1 task → Demo-Client / website-build*. (In Source mode, **Ctrl+E**, you'll see `%%sp-id:…%%` at the end of the line.)
2. In SP, open project **Demo-Client**: the task is there, tagged **website-build**, with an *Open in Obsidian* link in its notes. Click it; Obsidian jumps to the note.
3. Put the cursor back on the line and press **Ctrl+Alt+G**. SP starts its timer; Obsidian's status bar shows **⏱ Agree the sitemap…**.
4. After a minute press **Ctrl+Alt+O**: a timestamped line appears under **🛠 Ops Log**. Type a sentence.
5. Press **Ctrl+Alt+P** to stop, then **Ctrl+Alt+W**. Open today's note (**Ctrl+Alt+D**): the **⏱ Work Log** lists the minutes against *Demo Client / Website build*.
6. Tick the task in **SP**. Within about 10 seconds the checkbox in Obsidian ticks itself.
7. Tick **Deposit (50%)** under 💵 Payments by clicking it. Open the **Command Center** (**Ctrl+Alt+H**): *Received this month* shows **$1,500**.

> [!check] If every step behaved as described
> The Obsidian ↔ SP link works. Anything that didn't: see {{ref:troubleshooting}}. You can untick the items, or keep the example until you've finished Part 5.
