# Part 2 · Install the software

## The download list {#downloads}

Keep this page open; each chapter below walks through one install.

| Software | Download | Notes |
|---|---|---|
| Starter kit (vault, plugin, skill, prompts, this guide) | [Download the kit (ZIP)](https://github.com/21st-Century-CommunIT-Solutions/sp-obsidian-productivity-center/archive/refs/heads/main.zip) · [the kit's page on GitHub](https://github.com/21st-Century-CommunIT-Solutions/sp-obsidian-productivity-center) | The ZIP is always the newest version. |
| Super Productivity | [super-productivity.com](https://super-productivity.com/) · [GitHub releases](https://github.com/johannesjo/super-productivity/releases/latest) | Windows file: `Super-Productivity-Setup-x64.exe` |
| Obsidian | [obsidian.md/download](https://obsidian.md/download) | |
| Claude Desktop | [claude.com/download](https://claude.com/download) | Sign in with your Claude account. |
| Claude plans | [claude.com/pricing](https://claude.com/pricing) | Pro or higher. |
| *Optional:* Node.js (LTS) | [nodejs.org/en/download](https://nodejs.org/en/download) | Only for local WordPress test sites. |
| *Optional:* Git for Windows | [git-scm.com/download/win](https://git-scm.com/download/win) | Version history of the vault. |
| *Optional:* Ollama | [ollama.com/download](https://ollama.com/download) | Local AI. |
| *Optional:* Novamira (WordPress plugin) | [novamira.ai/download](https://novamira.ai/download/) · [Novamira Pro](https://novamira.ai/pro/) | Installed on your WordPress site, not on the PC. |
| *Optional:* gplplugins.club | [gplplugins.club](https://gplplugins.club/) | Premium WordPress plugins and themes. |

> [!tip] The quick way: winget
> Windows 10/11 has a built-in installer called **winget**. Click **Start**, type `PowerShell`, press **Enter**, and paste one line
> at a time. Each line downloads and installs the app for you:
>
> ```powershell
> winget install -e --id JohannesMillan.superProductivity
> winget install -e --id Obsidian.Obsidian
> ```
>
> If PowerShell says winget isn't recognised, use the download links above instead. Install Claude Desktop from
> [claude.com/download](https://claude.com/download).

## Install Super Productivity {#install-sp}

1. Download `Super-Productivity-Setup-x64.exe` from the links above (or use winget) and double-click it.
2. If Windows shows **"Windows protected your PC"**, click **More info › Run anyway**. Free open-source apps often aren't signed with a paid certificate; this is normal for SP.
3. Start **Super Productivity** from the Start menu. A short tour appears; follow it or close it.
4. Right-click its taskbar icon › **Pin to taskbar**.
5. **Make it start with Windows** (Obsidian can only talk to SP while SP is running):
    - Open the **Start** menu, find *Super Productivity*, right-click › **More › Open file location**. A folder opens with the shortcut selected; press **Ctrl+C**.
    - Press **Win+R**, type `shell:startup`, press **Enter**, and press **Ctrl+V** in the folder that opens.

> [!check] Check
> SP opens on **Today** with an empty list and an **Inbox** project in the left sidebar. Its version (**Settings › General**, bottom of the page) is 19 or newer.

> [!warning] Store version or normal version — pick one
> SP is also in the Microsoft Store. Either works, but don't install both: they keep separate data.

## Install Obsidian {#install-obsidian}

1. Go to [obsidian.md/download](https://obsidian.md/download) › **Download for Windows** (or use winget).
2. Run the downloaded `Obsidian-….exe`. It installs for your Windows user only (no administrator prompt) and opens when done.
3. Leave the welcome screen open; you'll open the starter vault in {{ref:vault}}.

> [!check] Check
> **Settings › General** (the gear at the bottom-left) shows *Current version* **1.14 or newer**. If not, click **Check for updates**.

## Install Claude Desktop {#install-claude}

1. Make sure you have a **paid Claude plan** (Pro or higher) at [claude.com/pricing](https://claude.com/pricing).
2. Go to [claude.com/download](https://claude.com/download) › **Download for Windows**, run the installer.
3. Open **Claude** from the Start menu and **sign in** with your Claude account.
4. Pin it to the taskbar. Claude Desktop must be **open** whenever you want Claude to reach your vault.
5. **Settings › Capabilities** (or the equivalent page in your version): make sure **code execution and file creation** is **on**.
   Skills, which this system relies on, need it.

> [!check] Check
> Claude opens, you're signed in, and you can start a chat. In the message box, the **+** button shows options such as
> *Add files*, *Add folder* or *Skills*.

> [!info] How Claude reaches your PC
> Claude's sessions run in Anthropic's cloud. While **Claude Desktop is open on your PC**, a session can read and write the
> folders you connect to it (you approve each folder once per session). Close the app or let the PC sleep, and the session keeps
> running but can't reach your files until you're back. Nothing is lost; the logging steps simply wait.

## Optional extras {#install-optional}

You can skip these now and come back later.

- **Node.js (LTS)** — only needed to connect Claude to WordPress sites that run **on your own PC** (local test sites).
  Download the *Windows Installer (.msi)* from [nodejs.org/en/download](https://nodejs.org/en/download) and accept the defaults.
- **Git for Windows** — gives your vault a full, private version history ({{ref:backups}}). Download from
  [git-scm.com/download/win](https://git-scm.com/download/win), accept the defaults.
- **Ollama** — runs a free AI model on your own PC for questions about your notes ({{ref:local-ai}}).
  Download from [ollama.com/download](https://ollama.com/download).
