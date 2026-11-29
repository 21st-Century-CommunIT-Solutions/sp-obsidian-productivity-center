#!/usr/bin/env python3
"""
session_export.py — turn a Claude session transcript (JSONL) into Obsidian-ready material.

Used by the "sp-obsidian-session-logger" skill inside a Claude session. Run it with the session's
transcript file; it writes three files into --out:
  transcript.md   the full conversation: every prompt verbatim, every reply, tools used (compact)
  prompts.md      just your prompts, verbatim, numbered with timestamps
  stats.json      start/end, active minutes per (Super Productivity) day, files delivered,
                  files written to your computer, artifacts, web pages read, tool counts

Secrets that look like  password: X  /  token=X  /  Bearer X  are replaced with [REDACTED].

Usage:
  python3 session_export.py --jsonl <session.jsonl> --out <folder> [--tz America/New_York]
                            [--day-start 04:00] [--idle-gap 30] [--title "..."]
                            [--prev-note <existing session note.md>] [--since <ISO time>]

Continued sessions: when a long session is continued, Claude starts a new transcript file and its
internal session id changes. Pass the existing session note with --prev-note: only events after the
note's `ended` time are exported (as the next "part"), and stats.json gains a "cumulative" block
(prompts, tool calls, minutes per day = previous + this part) to write back into the note and to send
with session_task. Claude's own carry-over summary is kept in the transcript but is not counted as a prompt.
"""
import argparse, datetime as dt, json, os, re, sys
from collections import Counter, defaultdict
try:
    from zoneinfo import ZoneInfo
except ImportError:  # pragma: no cover
    ZoneInfo = None

SECRET_RE = re.compile(
    r"(?i)((?:\b|_)(?:password|passwd|pwd|dbpass|pass|token|secret|api[_-]?key|access[_-]?key|auth[_-]?token)\b[\"']?\s*(?:\*\*)?\s*[:=]\s*(?:\*\*)?\s*[\"']?)([^\s\"'`*,;)]{3,})")
BEARER_RE = re.compile(r"(?i)(bearer\s+)([A-Za-z0-9._\-]{12,})")
HARNESS_PREFIXES = ("[Attachment from earlier", '@"/root/.claude/uploads', "The files from earlier in this conversation",
                    "Tool loaded.", "[SYSTEM NOTIFICATION", "<task-notification>")
CONTINUATION_PREFIX = "This session is being continued from a previous conversation"


def redact(s):
    s = SECRET_RE.sub(lambda m: m.group(1) + "[REDACTED]", s)
    return BEARER_RE.sub(lambda m: m.group(1) + "[REDACTED]", s)


def strip_reminders(s):
    s = re.sub(r"<system-reminder>.*?</system-reminder>", "", s, flags=re.S)
    return s.strip()


def raw_user_text(content):
    if isinstance(content, str):
        return strip_reminders(content)
    if any(b.get("type") == "tool_result" for b in content):
        return ""
    return strip_reminders("\n\n".join(b.get("text", "") for b in content if b.get("type") == "text"))


def read_prev_note(path):
    """Totals already recorded in an existing session note (frontmatter + 'Active time' line)."""
    txt = open(path, encoding="utf-8").read()
    fm = {}
    m = re.match(r"^---\n(.*?)\n---", txt, re.S)
    if m:
        for line in m.group(1).splitlines():
            k, _, v = line.partition(":")
            if v and not line.startswith((" ", "-")):
                fm[k.strip()] = v.strip().strip('"')
    act = re.search(r"Active time:.*", txt)
    days = {d: int(n) for d, n in re.findall(r"(\d{4}-\d{2}-\d{2}): (\d+) min", act.group(0))} if act else {}
    num = lambda k: int(fm[k]) if fm.get(k, "").isdigit() else 0
    return {"exported_through": fm.get("exported_through", ""), "ended": fm.get("ended", ""), "started": fm.get("started", ""), "session_id": fm.get("session_id", ""),
            "prompts": num("prompts"), "tool_calls": num("tool_calls"), "log_parts": num("log_parts") or 1, "minutes_by_date": days}


def user_text(content):
    """Return the human-typed text of a user message, or '' if it is a tool result / harness message."""
    if isinstance(content, str):
        blocks = [content]
    else:
        if any(b.get("type") == "tool_result" for b in content):
            return ""
        blocks = [b.get("text", "") for b in content if b.get("type") == "text"]
    keep = []
    for b in blocks:
        b = strip_reminders(b)
        if not b or b.startswith(HARNESS_PREFIXES):
            continue
        keep.append(b)
    return "\n\n".join(keep).strip()


def short(v, n=220):
    s = v if isinstance(v, str) else json.dumps(v, ensure_ascii=False)
    s = re.sub(r"\s+", " ", s)
    return s if len(s) <= n else s[: n - 1] + "…"


def tool_summary(name, inp):
    n = name.replace("mcp__remote-devices__", "device:").replace("mcp__", "")
    if not isinstance(inp, dict):
        return n
    for k in ("description", "query", "url", "file_path", "path", "subject", "skill", "method", "action"):
        if inp.get(k):
            return f"{n} — {short(str(inp[k]), 160)}"
    if "files" in inp:
        f = inp["files"]
        return f"{n} — {len(f)} file(s)"
    return n


def parse_ts(s):
    return dt.datetime.fromisoformat(s.replace("Z", "+00:00"))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--jsonl", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--tz", default="America/New_York")
    ap.add_argument("--day-start", default="04:00", help="SP 'Start time of the next day' (HH:MM)")
    ap.add_argument("--idle-gap", type=int, default=30, help="gaps longer than this many minutes are not counted as work")
    ap.add_argument("--title", default="")
    ap.add_argument("--prev-note", default="", help="existing session note: export only what came after it, add totals")
    ap.add_argument("--since", default="", help="ignore events at or before this ISO time")
    a = ap.parse_args()
    tz = ZoneInfo(a.tz) if ZoneInfo else dt.timezone(dt.timedelta(hours=-4))
    prior = read_prev_note(a.prev_note) if a.prev_note else None
    since = None
    if a.since:
        since = dt.datetime.fromisoformat(a.since)
    elif prior and prior["exported_through"]:
        since = dt.datetime.fromisoformat(prior["exported_through"])          # exact time of the last exported event
    if since is not None and since.tzinfo is None:
        since = since.replace(tzinfo=tz)
    h, m = (int(x) for x in a.day_start.split(":"))
    day_shift = dt.timedelta(hours=h, minutes=m)

    rows = []
    for line in open(a.jsonl, encoding="utf-8"):
        try:
            rows.append(json.loads(line))
        except json.JSONDecodeError:
            continue

    file_sid = next((d.get("sessionId") for d in rows if d.get("sessionId")), "")
    if since is None and prior and prior["ended"] and file_sid and file_sid == prior["session_id"]:
        # same transcript file logged before, without an exact marker: skip what the note already covers
        since = dt.datetime.fromisoformat(prior["ended"]).replace(tzinfo=tz) + dt.timedelta(minutes=1)
    # (a different session id means a new transcript file after a continuation: everything in it is new)
    events, turns, prompts = [], [], []
    tools = Counter()
    sent, written, artifacts, pages = [], [], [], []
    session_id = ""
    for d in rows:
        session_id = session_id or d.get("sessionId", "")
        t = d.get("type")
        if t not in ("user", "assistant") or d.get("isSidechain"):
            continue
        ts = parse_ts(d["timestamp"]).astimezone(tz)
        if since is not None and ts <= since:
            continue
        msg = d.get("message") or {}
        content = msg.get("content")
        events.append(ts)
        if t == "user":
            rawt = raw_user_text(content or "")
            if rawt.startswith(CONTINUATION_PREFIX):
                turns.append(("context", ts, rawt, []))
                continue
            txt = user_text(content)
            if txt:
                prompts.append((ts, txt))
                turns.append(("user", ts, txt, []))
            continue
        texts, calls = [], []
        for b in content if isinstance(content, list) else [{"type": "text", "text": str(content)}]:
            if b.get("type") == "text" and b.get("text", "").strip():
                texts.append(b["text"].strip())
            elif b.get("type") == "tool_use":
                name, inp = b.get("name", "?"), b.get("input") or {}
                tools[name] += 1
                calls.append(tool_summary(name, inp))
                if name == "SendUserFile":
                    for f in inp.get("files", []):
                        sent.append({"file": f, "caption": inp.get("caption", "")})
                if name.endswith("device_commit_files"):
                    for f in inp.get("files", []):
                        written.append(f.get("devicePath", ""))
                if name == "Artifact":
                    artifacts.append({"file": inp.get("file_path", ""), "url": inp.get("url", ""), "action": inp.get("action", "publish")})
                if name == "WebFetch" and inp.get("url"):
                    pages.append(inp["url"])
        if texts or calls:
            if turns and turns[-1][0] == "assistant":
                turns[-1][2].extend(texts); turns[-1][3].extend(calls)
            else:
                turns.append(("assistant", ts, texts, calls))

    # active time per SP day
    events.sort()
    per_day = defaultdict(float)
    gap = dt.timedelta(minutes=a.idle_gap)
    for prev, cur in zip(events, events[1:]):
        if cur - prev <= gap:
            day = (prev - day_shift).date().isoformat()
            per_day[day] += (cur - prev).total_seconds() / 60
    per_day = {k: round(v) for k, v in sorted(per_day.items()) if round(v) > 0}

    os.makedirs(a.out, exist_ok=True)
    start, end = (events[0], events[-1]) if events else (None, None)
    fmt = lambda x: x.strftime("%Y-%m-%d %H:%M")

    # transcript.md
    L = [f"# Transcript — {a.title or 'Claude session'}", "",
         f"*Session `{session_id}` · {fmt(start) if start else '?'} → {fmt(end) if end else '?'} ({a.tz}) · "
         f"{len(prompts)} prompts · {sum(tools.values())} tool calls · {sum(per_day.values())} active minutes*", "",
         "> [!info] Generated by session_export.py. Prompts and replies are verbatim; tool activity is summarised; values that look like secrets are redacted.", ""]
    part = (prior["log_parts"] + 1) if prior else 1
    if part > 1:
        L.insert(2, f"*Part {part} — continued session (earlier parts are above this one in the transcript note).*")
        L.insert(3, "")
    n = prior["prompts"] if prior else 0
    for role, ts, body, calls in turns:
        if role == "context":
            L += [f"> [!note]- Context carried over · {fmt(ts)} (Claude's own summary of the earlier part — not a prompt)"]
            L += ["> " + x if x else ">" for x in redact(body).splitlines()] + [""]
            continue
        if role == "user":
            n += 1
            L += [f"## 🧑 Prompt {n} · {fmt(ts)}", "", redact(body), ""]
        else:
            L += [f"### 🤖 Claude · {fmt(ts)}", ""]
            if body:
                L += [redact("\n\n".join(body)), ""]
            if calls:
                L += [f"> [!example]- Tools used ({len(calls)})"] + [f"> - {redact(c)}" for c in calls] + [""]
    open(os.path.join(a.out, "transcript.md"), "w", encoding="utf-8").write("\n".join(L).rstrip() + "\n")

    # prompts.md
    P = []
    for i, (ts, txt) in enumerate(prompts, (prior["prompts"] + 1) if prior else 1):
        P += [f"#### Prompt {i} · {fmt(ts)}", "", redact(txt), ""]
    open(os.path.join(a.out, "prompts.md"), "w", encoding="utf-8").write("\n".join(P).rstrip() + "\n")

    stats = {
        "session_id": session_id,
        "start": start.isoformat() if start else None, "end": end.isoformat() if end else None,
        "prompts": len(prompts), "tool_calls": sum(tools.values()), "tools": dict(tools.most_common()),
        "active_minutes_total": sum(per_day.values()), "minutes_by_date": per_day,
        "files_sent": sent, "files_written_to_computer": sorted(set(written)),
        "artifacts": artifacts, "web_pages_read": sorted(set(pages)),
        "part": part,
    }
    cum_days = dict((prior or {}).get("minutes_by_date") or {})
    for k, v in per_day.items():
        cum_days[k] = cum_days.get(k, 0) + v
    stats["cumulative"] = {
        "prompts": ((prior or {}).get("prompts") or 0) + len(prompts),
        "tool_calls": ((prior or {}).get("tool_calls") or 0) + sum(tools.values()),
        "minutes_by_date": dict(sorted(cum_days.items())),
        "active_minutes_total": sum(cum_days.values()),
        "started": ((prior or {}).get("started") or (start.strftime("%Y-%m-%dT%H:%M") if start else None)),
        "ended": end.strftime("%Y-%m-%dT%H:%M") if end else ((prior or {}).get("ended") or None),
        "log_parts": part,
        "exported_through": end.isoformat(timespec="seconds") if end else ((prior or {}).get("exported_through") or None),
        "first_session_id": ((prior or {}).get("session_id") or session_id),
    }
    json.dump(stats, open(os.path.join(a.out, "stats.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print(json.dumps({k: stats[k] for k in ("session_id", "start", "end", "prompts", "tool_calls", "active_minutes_total", "minutes_by_date", "part", "cumulative")}, indent=1))


if __name__ == "__main__":
    sys.exit(main())
