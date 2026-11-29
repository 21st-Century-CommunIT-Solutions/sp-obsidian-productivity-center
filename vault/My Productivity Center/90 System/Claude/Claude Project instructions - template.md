---
type: reference
kind: prompt
topic: "claude project setup"
---
# Claude Project instructions — template

Every **Claude Project** is one **project note** in this vault. When you create a Claude Project, paste this into its
**Instructions** (Claude → Projects → your project → *Instructions* → Edit) and fill in the two names and the folder:

```text
This Claude Project is the project "Website build" (client: Demo Client) in my SP+Obsidian Productivity Center.
Vault folder: C:\Users\<you>\Documents\My Productivity Center
Follow the sp-obsidian-session-logger skill in every chat: brief from the vault at the start, keep the session journal,
file every deliverable into the vault, and log the session at milestones and when I say "log" or "wrap up".
```

For a **website project**, add the whole *Master Prompt — WordPress + Novamira Pro* (in `90 System/Novamira`) below it,
with its Site Profile filled in.

Then, in the project note, set `claude_project:` to the Claude Project's exact name (same spelling and capitals).
