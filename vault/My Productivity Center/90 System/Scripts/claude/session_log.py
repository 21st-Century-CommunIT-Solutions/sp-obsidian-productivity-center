#!/usr/bin/env python3
"""
session_log.py — one-step session logging for the SP+Obsidian Productivity Center vault.

Run inside a Claude session. It reads the session's transcript (JSONL, all parts) plus a short summary
file written by Claude, and writes ONE command file for SP Bridge (1.2.0+). SP Bridge then does all
vault-side work on the PC, at no token cost: creates or extends the session note and transcript note
(only events newer than the note's `exported_through` are added, so re-logging and retries never
duplicate), totals active minutes per Super Productivity day across parts, adds the Ops Log line,
creates the SP tasks listed under "## Tasks" (once each) and keeps the session's SP time task current.

Usage:
  python3 session_log.py --summary summary.md --claude-project "Website build" \
      --session-url "https://claude.ai/code/session_…" --out <folder>
  [--jsonl FILE ...]   default: every *.jsonl directly under ~/.claude/projects/*/
  [--tz America/New_York] [--day-start 04:00] [--idle-gap 30]

summary.md (all parts optional except title):
  title: Short topic of the session
  outcome: 3–6 sentences: what was asked, what was delivered, current state.
  ## Decisions
  - …
  ## Done
  - 13:29 — what was done
  ## Assets
  - [[Wrapper note]] — what it is
  ## Next steps
  - …
  ## Open questions
  - …
  ## Tasks
  - Task title | due 2026-11-01 | notes: context | sub: Step A; Step B
  (optional header lines `claude_project:` and `session_url:` stand in for the command-line options)

Prints the command file path and the vault path to commit it to.
"""
import argparse, datetime as dt, glob, json, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from session_export import (redact, strip_reminders, user_text, raw_user_text, tool_summary, parse_ts,  # noqa: E402
                            CONTINUATION_PREFIX)
try:
    from zoneinfo import ZoneInfo
except ImportError:  # pragma: no cover
    ZoneInfo = None

SECTION_KEYS = {"decisions": "decisions", "done": "done", "what was done": "done", "assets": "assets",
                "next steps": "next_steps", "open questions": "questions", "questions": "questions", "tasks": "tasks"}


def parse_summary(text):
    out = {"title": "", "outcome": "", "claude_project": "", "session_url": ""}
    cur = None
    head = []
    for line in text.splitlines():
        m = re.match(r"^##\s+(.*)$", line)
        if m:
            cur = SECTION_KEYS.get(m.group(1).strip().lower())
            if cur:
                out.setdefault(cur, [])
            continue
        if cur is None:
            head.append(line)
            continue
        if line.strip():
            if re.match(r"^\s*([-*]|\d+\.)\s", line) or not out[cur]:
                out[cur].append(line.strip())
            else:
                out[cur][-1] += " " + line.strip()      # continuation line
    key = None
    for line in head:
        m = re.match(r"^(title|outcome|claude_project|session_url)\s*:\s*(.*)$", line, re.I)
        if m:
            key = m.group(1).lower(); out[key] = m.group(2).strip()
        elif key and line.strip():
            out[key] += " " + line.strip()
    tasks = []
    for t in out.pop("tasks", []):
        parts = [x.strip() for x in re.sub(r"^\s*[-*]\s+(\[.\]\s+)?", "", t).split("|")]
        task = {"title": parts[0]}
        for x in parts[1:]:
            m = re.match(r"^(due|notes?|sub(?:tasks)?)\s*:?\s*(.*)$", x, re.I)
            if not m:
                continue
            k, v = m.group(1).lower(), m.group(2).strip()
            if k == "due" and re.match(r"^\d{4}-\d{2}-\d{2}$", v):
                task["due"] = v
            elif k.startswith("note"):
                task["notes"] = v
            elif k.startswith("sub"):
                task["subtasks"] = [s.strip() for s in v.split(";") if s.strip()]
        if task["title"]:
            tasks.append(task)
    out["tasks"] = tasks
    for k in ("title", "outcome"):
        out[k] = redact(out[k])
    for k in ("decisions", "done", "assets", "next_steps", "questions"):
        out[k] = [redact(x) for x in out.get(k, [])]
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--summary", required=True)
    ap.add_argument("--claude-project", default="")
    ap.add_argument("--session-url", default="")
    ap.add_argument("--out", required=True)
    ap.add_argument("--jsonl", nargs="*")
    ap.add_argument("--tz", default="America/New_York")
    ap.add_argument("--day-start", default="04:00")
    ap.add_argument("--idle-gap", type=int, default=30)
    a = ap.parse_args()
    tz = ZoneInfo(a.tz) if ZoneInfo else dt.timezone(dt.timedelta(hours=-4))
    files = a.jsonl or sorted(glob.glob(os.path.expanduser("~/.claude/projects/*/*.jsonl")), key=os.path.getmtime)
    if not files:
        sys.exit("no transcript (*.jsonl) found")

    turns, events, seen = [], set(), set()
    session_id = ""
    for path in files:
        for line in open(path, encoding="utf-8"):
            try:
                d = json.loads(line)
            except json.JSONDecodeError:
                continue
            if d.get("sessionId") and not session_id:
                session_id = d["sessionId"]           # id of the oldest transcript file = the session's first id
            t = d.get("type")
            if t not in ("user", "assistant") or d.get("isSidechain") or not d.get("timestamp"):
                continue
            ts = parse_ts(d["timestamp"]).astimezone(tz).isoformat(timespec="seconds")
            events.add(ts)
            content = (d.get("message") or {}).get("content")
            if t == "user":
                rawt = raw_user_text(content or "")
                if rawt.startswith(CONTINUATION_PREFIX):
                    turn = {"ts": ts, "role": "context", "text": redact(rawt)}
                else:
                    txt = user_text(content or "")
                    if not txt:
                        continue
                    turn = {"ts": ts, "role": "user", "text": redact(txt)}
            else:
                texts, calls, names, written, pages = [], [], [], [], []
                for b in content if isinstance(content, list) else [{"type": "text", "text": str(content)}]:
                    if b.get("type") == "text" and b.get("text", "").strip():
                        texts.append(b["text"].strip())
                    elif b.get("type") == "tool_use":
                        name, inp = b.get("name", "?"), b.get("input") or {}
                        names.append(name); calls.append(redact(tool_summary(name, inp)))
                        if name.endswith("device_commit_files"):
                            written += [f.get("devicePath", "") for f in inp.get("files", [])]
                        if name == "WebFetch" and inp.get("url"):
                            pages.append(inp["url"])
                if not texts and not calls:
                    continue
                turn = {"ts": ts, "role": "assistant", "text": redact("\n\n".join(texts)), "calls": calls, "tools": names,
                        "written": written, "pages": pages}
            sig = (turn["ts"], turn["role"], turn["text"][:300], len(turn.get("calls", [])))
            if sig in seen:                               # the copied tail of a continued session
                continue
            seen.add(sig)
            turns.append(turn)   # one entry per message; SP Bridge merges a reply's messages after dropping already-logged ones
    turns.sort(key=lambda x: x["ts"])

    summary = parse_summary(open(a.summary, encoding="utf-8").read())
    a.claude_project = a.claude_project or summary.pop("claude_project", "")   # header lines (inbox imports)
    a.session_url = a.session_url or summary.pop("session_url", "")
    summary.pop("claude_project", None); summary.pop("session_url", None)
    now = dt.datetime.now(tz)
    url_id = a.session_url.rstrip("/").split("session_")[-1] if "session_" in a.session_url else ""
    cid = f"{now:%Y-%m-%dT%H%M%S}-{(session_id or url_id or 'session')[:8]}-log"
    cmd = {"id": cid, "min_plugin_version": "1.2.0", "source": f"Claude session {summary.get('title') or ''}".strip(),
           "actions": [{"action": "session_log", "payload": {
               "version": 1, "session_id": session_id, "session_url": a.session_url, "claude_project": a.claude_project,
               "day_start": a.day_start, "idle_gap_minutes": a.idle_gap, "tz": a.tz,
               "summary": summary, "turns": turns, "events": sorted(events)}}]}
    os.makedirs(a.out, exist_ok=True)
    out = os.path.join(a.out, cid + ".json")
    json.dump(cmd, open(out, "w", encoding="utf-8"), ensure_ascii=False)
    prompts = sum(1 for t in turns if t["role"] == "user")
    print(json.dumps({"command_file": out,
                      "commit_to": "90 System\\Exchange\\commands\\after-update\\" + cid + ".json",
                      "session_id": session_id, "turns": len(turns), "prompts": prompts,
                      "first": turns[0]["ts"] if turns else None, "last": turns[-1]["ts"] if turns else None,
                      "tasks": len(summary["tasks"]), "bytes": os.path.getsize(out)}, indent=1))


if __name__ == "__main__":
    sys.exit(main())
