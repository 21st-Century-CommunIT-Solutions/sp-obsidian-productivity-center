# Part 8 · Free local AI (optional)

## Ollama, Copilot and Smart Connections {#local-ai}

Claude is best for real work: websites, documents, code. For quick questions about **your own notes** ("what's overdue?",
"summarise this project"), a small AI running **on your PC** is free and private.

| Piece | What it does | Get it |
|---|---|---|
| **Ollama** | Runs AI models on your PC | [ollama.com/download](https://ollama.com/download) |
| **Copilot** (Obsidian plugin, by Logan Yang) | Chat with your vault; runs the five SPO commands | [Copilot](https://community.obsidian.md/plugins/copilot) |
| **Smart Connections** (by Brian Petro) | Shows related notes for whatever you're reading | [Smart Connections](https://community.obsidian.md/plugins/smart-connections) |

**Set up Ollama (once)**

1. Install Ollama from the link above. It runs in the system tray.
2. Click **Start**, type `PowerShell`, press **Enter**, and download a small model:

```powershell
ollama pull llama3.2:3b
```

3. A bigger model (e.g. `llama3.1:8b`) gives better answers if your PC has a graphics card with 8 GB or more.

**Set up Copilot**

1. Install **Copilot** from Obsidian's Community plugins and enable it.
2. **Settings › Copilot › Model**: add a model with provider **Ollama** and name `llama3.2:3b` (base URL `http://127.0.0.1:11434`). Make it the default.
3. **Settings › Copilot › Commands**: the custom-prompts folder is `copilot/copilot-custom-prompts`. The kit's five commands appear:

| Command | Keys | What it does |
|---|---|---|
| **SPO - Project status** | Ctrl+Alt+Shift+S | Open a project's brief first; get status, overdue items, next 3 actions, money |
| **SPO - Weekly review** | Ctrl+Alt+Shift+W | Reads the Weekly Digest; summarises the week |
| **SPO - Draft next steps as tasks** | Ctrl+Alt+Shift+T | Select text › turns it into checkbox lines (then Ctrl+Alt+S) |
| **SPO - Draft Ops Log entry** | Ctrl+Alt+Shift+O | Select text › one clean Ops Log line |
| **SPO - Context for Claude** | Ctrl+Alt+Shift+H | Open a project's brief › a compact block to paste into a Claude chat, so Claude needn't read the vault |

**Set up Smart Connections:** install and enable it; let it index the vault once (a few minutes). Its side panel then lists related notes for the open note.

> [!tip] The briefs
> The Bridge writes a plain-text **brief** for every project, plus a **Weekly Digest**, in `90 System/Briefs`. They're short on purpose
> so small local models (and Claude) can read them quickly. Don't edit them; they're rewritten automatically (or press **Ctrl+Alt+B**).
