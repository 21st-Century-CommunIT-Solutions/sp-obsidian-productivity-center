# Part 7 · WordPress sites with Novamira (optional)

## Why Novamira {#novamira-why}

**Novamira** is a WordPress plugin that turns your site into an **MCP server**: a doorway Claude can use to work *inside* the site.
It can read settings, posts and plugin data, run WP-CLI and PHP, and build pages, instead of you copying code back and forth.
The core plugin is free and open source.

**Novamira Pro** (paid add-on; novamira.ai lists plans from €69 a year at the time of writing, see [novamira.ai/pro](https://novamira.ai/pro/))
adds two things this system leans on:

- **Memory between sessions.** Each site keeps its own development log: decisions, fixes, standing rules. Claude reads it at the
  start of every session, writes to it as it works, and this system copies it into your vault.
- **Expertise** for popular builders and plugins (Elementor, Bricks, ACF, JetEngine, form plugins and more), so Claude gets things right the first time.

> [!tip] 21CCS recommends Novamira Pro
> Without Pro there is no site memory, so every session starts from scratch and the vault has nothing to sync. If you build or look
> after WordPress sites for clients, Pro pays for itself quickly.

> [!danger] Full access means full responsibility
> Novamira gives Claude the same power as an administrator with server access. Novamira's own advice is to keep its AI abilities
> on **development and staging sites** and to keep **backups**. On a live site: take a backup first, and keep the Master Prompt's
> safety rules ({{ref:master-prompt}}).

## Install Novamira and connect Claude {#novamira-connect}

**On the WordPress site** (WordPress 6.9+, PHP 8.0+):

1. Download the plugin ZIP from [novamira.ai/download](https://novamira.ai/download/).
2. WordPress admin › **Plugins › Add New › Upload Plugin** › choose the ZIP › **Install Now** › **Activate**.
3. *(Pro)* Buy Novamira Pro, install its ZIP the same way, and enter your licence under **Novamira › License**.

**In Claude** (recommended: OAuth sign-in; works in cloud sessions too):

1. Claude › **Settings › Connectors** › **Add custom connector**.
2. **Name:** `novamira-<site>`, e.g. `novamira-demo-client`. (Keep "novamira" in the name.)
3. **URL:** `https://<your-site>/wp-json/mcp/novamira-oauth`. Leave the *Advanced* client ID and secret empty. **Add**.
4. A browser window opens: log in to WordPress as an administrator and **approve** the connection.
5. *(Novamira › Configuration in WordPress shows these steps with your real address filled in.)*

> [!check] Check
> Start a new chat and ask: `Using the novamira-demo-client connector, list the plugins installed on the site.`
> Claude should use three tools (*Discover Abilities*, *Get Ability Info*, *Execute Ability*) and list your plugins.

> [!info] Test sites on your own PC
> Sites that run only on your PC (e.g. LocalWP) can't be reached from the cloud. For those, Novamira › Configuration offers a
> **setup prompt** that Claude Desktop uses to add a local connection; it needs **Node.js** ({{ref:install-optional}}). Revoke any connection
> under **Novamira › Manage Connections**.

**Record it in your vault:** open the project note and set `novamira_server: "novamira-demo-client"`. The session-logger skill then
syncs that site's memory at the start of every session and at every log.

## Premium plugins through gplplugins.club {#gpl}

Many client sites need premium plugins and themes (page builders, form plugins, add-ons). 21CCS sources them through a
**gplplugins.club Lifetime membership**, which gives unlimited downloads and updates for a single payment, and the club's
**auto installer**, which installs and updates the plugins you choose straight from your WordPress admin.

1. Join at [gplplugins.club](https://gplplugins.club/) and choose the **Lifetime** membership (the club offers it for limited periods; check the current offer).
2. Log in to your account and download the club's **auto installer** plugin from your account's download area.
3. Install it on the site (**Plugins › Add New › Upload Plugin**), activate it, and connect it to your membership as its instructions say.
4. Install and update premium plugins from the installer's screen.

> [!warning] Read before you buy
> - GPL clubs redistribute plugins under the GPL licence; they're **not the original developer**. You don't get the developer's support
>   or licence key, and some features that call the developer's servers may not work.
> - Reviews of GPL clubs, this one included, are **mixed**: some report billing and support problems, others are happy. Pay with a
>   method you can dispute, and keep receipts.
> - Install on a **staging** site first, keep **backups**, and scan new plugins with your security plugin. For a client's
>   business-critical plugin, consider buying the official licence.

## The Master Prompt and the memory prompts {#master-prompt}

All prompts are in your vault under **`90 System/Novamira`**:

| File | Use it |
|---|---|
| **Master Prompt - WordPress + Novamira Pro** | Paste into the **Instructions** of every website Claude Project, below the project template. Fill in the *Site Profile* once. |
| **Prompt - Session start (brief from Novamira memory)** | First message of a website session |
| **Prompt - Record to Novamira memory** | After a fix, decision or discovery |
| **Prompt - Memory scan (standing rules and candidates)** | Monthly, or before updating the Master Prompt |
| **Prompt - Wrap up (memory + vault log)** | End of a website session |

**What the Master Prompt makes Claude do:** read the site's **standing rules** in memory before every action; ask before anything
destructive; never delete backups or snippets itself; verify on the live site before writing code; back up before big changes;
never handle your passwords; and write every decision, fix and lesson to **Novamira memory as it goes**, using exact markers:

- `<SITE> STANDING RULE · <title>` — a rule for that site, one per entry
- `MASTER PROMPT CANDIDATE - <title>` — a lesson worth adding to the Master Prompt for all sites
- `SUPERSEDED by #<id> on <date>` — added to an entry that's been replaced

**How the memory reaches your vault:** at the start of each session and at every log, the skill compares the site's memory list with
a marker file (`90 System/Exchange/novamira-sync/<connector>.json`) and copies each new or changed memory into
`50 Reference/<Client>/Novamira memory/<memory name>.md`. Your vault always has an up-to-date, searchable copy of every site's
history, and Copilot can answer questions about it offline.
