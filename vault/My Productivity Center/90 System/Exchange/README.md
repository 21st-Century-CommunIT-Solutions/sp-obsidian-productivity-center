---
type: system
---
# Exchange folder (do not edit by hand)

This folder is how Claude and the **SP+Obsidian Bridge** plugin talk to each other through plain files.

| File / folder | Written by | What it is |
|---|---|---|
| `registry.json` | the Bridge, every few minutes | Your clients, projects, Claude Project mapping, session notes and open SP tasks. Claude reads this first. |
| `commands/` and `commands/after-update/` | Claude | Requests ("file this session log", "create these tasks", "add 30 minutes"). The Bridge runs them within ~15 seconds while Obsidian is open. |
| `processed/` | the Bridge | Requests that have run. |
| `results/` | the Bridge | The answer to each request (what was done, any warnings). |
| `novamira-sync/` | Claude | Markers recording which Novamira memories were already copied into the vault. |
| `inbox-local/` | local AI (optional) | Drafts written by a local model, waiting for a full Claude session to file them. |

If Obsidian is closed, requests simply wait and run the next time it opens.
