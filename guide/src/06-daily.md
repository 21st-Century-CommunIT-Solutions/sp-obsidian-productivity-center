# Part 6 · Daily use

## The daily routine {#daily}

**Morning (5 minutes)**

1. Start your PC. SP starts by itself; open **Obsidian**: it opens on the **Command Center**.
2. Look at **🚦 Deliverables** (overdue and due soon) and **💵 Receivables** (money owed).
3. In SP, drag today's tasks into **Today**.

**While working**

- Start a timer: hover a task in SP › **▶**, or put the cursor on a checkbox in Obsidian › **Ctrl+Alt+G**.
- Jot what you did: **Ctrl+Alt+O** in the project note adds a timestamped Ops Log line.
- New to-do: type `- [ ] …` in the project note › **Ctrl+Alt+S**.
- Claude work: open the project's Claude Project › new chat › `Brief me on this project.` › work › Claude logs it.

**End of day (3 minutes)**

1. In SP, click **Finish Day**.
2. Open today's note (**Ctrl+Alt+D**): the **⏱ Work Log** is already filled in. Write two lines in **🌙 End-of-day review**.

## Starting new work {#new-work}

**A new client**

1. In SP: create a project named like the client, no spaces (e.g. `Acme-Bakery`).
2. In Obsidian: **Ctrl+Alt+Shift+C**. Answer the questions (name, status, SP project name, contact, colour). The note lands in `10 Clients`.

**A new project (or a proposal)**

1. In SP: create the tag (e.g. `acme-ecommerce`).
2. In Obsidian: **Ctrl+Alt+Shift+P**. Pick the client, then answer: name, status, billing, fee, deadline, SP tag, **Claude Project name**, payment plan.
   The note lands in `20 Projects` with payment lines already written.
3. In Claude: create the **Claude Project** with the same name and paste the instructions template ({{ref:claude-projects}}).

**A meeting:** **Ctrl+Alt+Shift+M**. Pick the project; the note lands in `40 Meetings`. Action items are checkboxes: **Ctrl+Alt+S** sends them to SP.

**Reference material** (research, how-tos, audits, AI output): **Ctrl+Alt+Shift+R**, pick project or client.

## Payments, invoices and retainers {#payments}

Payments are checkbox lines in the project note's **💵 Payments** section:

```markdown
- [ ] Deposit (50%) [amount:: 1500] 📅 2026-12-01 #payment
```

- When you send the invoice, add `[invoiced:: 2026-11-30]` to the line.
- When the money arrives, **tick the box** by clicking it. Tasks adds `✅ <date>`; the Command Center counts it as received this month.
- Add a line any time with **Ctrl+Alt+4**.
- **Retainers:** choose *Retainer (monthly)* when creating the project; add one payment line per month.

> [!warning] Amounts are plain numbers
> Write `[amount:: 1500]`: no `$`, no commas.

## Weekly review and closing projects {#weekly}

**Weekly review (Friday, 20 minutes)**

1. **Ctrl+Alt+B** refreshes the project briefs and the **Weekly Digest** (`90 System/Briefs`).
2. Read the Weekly Digest, or run the Copilot command **SPO - Weekly review** ({{ref:local-ai}}).
3. Chase overdue payments; move dates that slipped; plan next week in SP's Planner.

**Delivering and closing a project**

1. On the Command Center's pipeline board, drag the project card to **delivered** (or set `status: delivered`).
2. When the last payment is ticked, set `status: closed`.
3. Archive the Claude Project in Claude if you like; the vault keeps the whole record.
