#!/usr/bin/env python3
"""Claude limit advisor for the AI office. It never pauses or blocks anything.

Goal: use almost the whole 5-hour window by the time it resets, without hitting
the limit early. Claude reports only "allowed / blocked" plus a reset time, so
usage is measured from each run's tokens, in "units":
  units = (input + 0.1 * cached input + 5 * output) / 1000, x1.67 for Opus.
Observed: the 5-hour limit was hit at ~4,300-4,800 units (shared with the
owner's own Claude chats), so the target is a little under that.

Every 2 minutes it compares usage with a straight line from 0 (window start) to
TARGET (reset) and writes advice into task TES-62 "Claude limit holati",
assigned to the CEO. When the advice changes, it comments there, which wakes
the CEO to re-plan: speed up, keep going, slow down, or finish with the most
important task only.

Run:  python3 ~/.paperclip-studio/usage-guard.py          (loop every 2 min)
      python3 ~/.paperclip-studio/usage-guard.py --once   (one update, prints it)
      python3 ~/.paperclip-studio/usage-guard.py --test   (self-check, no API calls)
"""
import json, os, sys, time, urllib.request, urllib.error
from datetime import datetime, timedelta, timezone

API = "http://127.0.0.1:3100/api"
COMPANY = "65b01705-7de8-420e-a997-eb23db33fa3d"
CEO_ID = "555e3c65-577d-48a7-ae5f-1311f54c69bb"
# shortcut: the limit is an estimate from two observed limit hits; adjust TARGET if reality differs.
# Recalibrated 2026-11-26: the owner's Claude usage page showed ~50% used when agents had used ~2,980 units,
# so the real 5-hour limit is ~6,000 units; earlier hits at ~4,300 also included the owner's own long chats.
TARGET = float(os.environ.get("GUARD_WINDOW_UNITS", 5200))
UNITS_PER_AGENT_MIN = 25.0  # measured: one Sonnet agent run uses ~200 units over ~8 minutes
WAKE_GAP = timedelta(minutes=20)  # at most one CEO wake per 20 minutes
TZ = timezone(timedelta(hours=8))  # Asia/Kuala_Lumpur
STATE = os.path.expanduser("~/.paperclip-studio/usage-guard-state.json")
LIMIT_CODE = "native_provider_terminal_failed"
STATUS_TITLE = "Claude limit holati (doimiy, avtomatik — yopmang)"


def call(method, path, body=None):
    req = urllib.request.Request(API + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def ts(s):
    return datetime.fromisoformat(s.replace("Z", "+00:00"))


def units(run):
    n = lambda v: int(v or 0)
    u = n(run.get("inputTokens")) + 0.1 * n(run.get("cachedInputTokens")) + 5 * n(run.get("outputTokens"))
    return u * (1.67 if "opus" in ((run.get("usageJson") or {}).get("model") or "") else 1) / 1000


def assess(runs, now, window_start, limit_until):
    """Pure. Returns (level, used, on_track, remaining, minutes_left, parallel_agents).

    level: 'tezlashtir' (behind, use more) | 'meyorida' | 'sekinlashtir' (ahead)
           | 'oxirgi' (last 10%: only the most important) | 'tugadi' (limit hit)."""
    ws = window_start if window_start and now - window_start < timedelta(hours=5) else now - timedelta(hours=5)
    used = sum(units(r) for r in runs if ts(r["createdAt"]) >= ws)
    elapsed = min(1.0, (now - ws) / timedelta(hours=5)) if window_start else 0.5
    minutes_left = max(1.0, (ws + timedelta(hours=5) - now) / timedelta(minutes=1))
    on_track = TARGET * elapsed
    remaining = max(0.0, TARGET - used)
    parallel = max(1, min(4, round(remaining / minutes_left / UNITS_PER_AGENT_MIN)))
    if limit_until and now < limit_until:
        level = "tugadi"
    elif remaining <= TARGET * 0.10:
        level, parallel = "oxirgi", 1
    elif used < on_track * 0.85:
        level = "tezlashtir"
    elif used > on_track * 1.15:
        level = "sekinlashtir"
    else:
        level = "meyorida"
    return level, used, on_track, remaining, minutes_left, parallel


def notice_windows(run_id):
    events = call("GET", f"/heartbeat-runs/{run_id}/events?limit=1000")
    found = []
    for e in events if isinstance(events, list) else events.get("events", []):
        for d in ((e.get("payload") or {}).get("prpEvent", {}).get("payload", {}).get("details") or []):
            if isinstance(d, dict) and d.get("name") == "rateLimits":
                found = json.loads(d["value"]).get("windows", [])  # keep the newest notice
    return found


def window_info(runs, now):
    """(window start, limit-hit-until) from the newest runs' rate-limit notices."""
    start, until = None, None
    for r in runs[:5]:
        if ts(r["createdAt"]) < now - timedelta(hours=5):
            break
        resets = [w for w in notice_windows(r["id"]) if w.get("resetsAt")]
        five = [w for w in resets if w.get("id", "").endswith("five_hour")]
        if five and not start:
            start = ts(five[0]["resetsAt"]) - timedelta(hours=5)
        if r.get("errorCode") == LIMIT_CODE and resets and not until:
            until = max(ts(w["resetsAt"]) for w in resets)
    return start, until


ADVICE = {
    "tezlashtir": "TEZLASHTIR: limit sarflanmay qolyapti. Hozir {p} ta agentni parallel ishlating: navbatdagi muhim "
                  "ishlarni, keyin foydali qo'shimcha ishlarni (backlog) bering. Oyna tugaguncha limitdan to'liq foydalaning.",
    "meyorida": "ME'YORIDA: tezlik to'g'ri. Taxminan {p} ta agent parallel ishlasin, ishlarni muhimlik tartibida bering.",
    "sekinlashtir": "SEKINLASHTIR: limit rejadan tez ketyapti. {p} ta agentgacha kamaytiring, faqat muhimroq ishlarni "
                    "davom ettiring, ikkinchi darajalilarini keyingi oynaga qoldiring.",
    "oxirgi": "OXIRGI 10%: faqat eng muhim bitta ish davom etsin. Yangi vazifa bermang, qolganini oyna yangilangandan "
              "keyingi rejaga yozing.",
    "tugadi": "TUGADI: limit tugagan. Hech narsa boshlamang, oyna yangilanishini kuting.",
}


def stalled(runs, now, status_issue_id):
    """No run started or running for 30 minutes while agents still have open tasks."""
    if any(r["status"] in ("running", "queued") or ts(r["createdAt"]) > now - timedelta(minutes=30) for r in runs[:20]):
        return False
    issues = call("GET", f"/companies/{COMPANY}/issues")
    issues = issues if isinstance(issues, list) else issues.get("issues", [])
    return any(i.get("assigneeAgentId") and i["id"] != status_issue_id and i.get("status") in ("todo", "in_progress")
               for i in issues)


def status_issue(state):
    if state.get("status_issue_id"):
        return state["status_issue_id"]
    i = call("POST", f"/companies/{COMPANY}/issues", {"title": STATUS_TITLE, "status": "todo", "priority": "high",
              "assigneeAgentId": CEO_ID, "description": "Avtomatik limit holati."})
    state["status_issue_id"] = i["id"]
    return i["id"]


def check():
    now = datetime.now(timezone.utc)
    state = json.load(open(STATE)) if os.path.exists(STATE) else {}
    runs = call("GET", f"/companies/{COMPANY}/heartbeat-runs?limit=200")
    runs = runs if isinstance(runs, list) else runs.get("runs", runs)
    start, until = window_info(runs, now)
    level, used, on_track, remaining, mins, par = assess(runs, now, start, until)
    local = lambda t: t.astimezone(TZ).strftime("%H:%M")
    reset = local(start + timedelta(hours=5)) if start else "noma'lum"
    advice = ADVICE[level].format(p=par)
    lines = [
        f"**{advice}**",
        "",
        f"- 5 soatlik oyna: **{used:.0f} / {TARGET:.0f}** birlik ishlatildi ({used / TARGET:.0%}). "
        f"Reja bo'yicha hozir ~{on_track:.0f} bo'lishi kerak edi.",
        f"- Qolgan: **{remaining:.0f}** birlik, **{mins:.0f} daqiqa**. Oyna yangilanadi: **{reset}**.",
        f"- Maqsad: oyna yangilanishiga yaqin limitning ~97% ishlatilgan bo'lsin, lekin undan oldin tugamasin.",
        "",
        f"Yangilandi: {local(now)}. Bu vazifa doimiy: uni yopmang, faqat shu maslahatga qarab ishni rejalashtiring.",
    ]
    issue = status_issue(state)
    changed = state.get("level") != level
    if changed or now - ts(state.get("last_update", "2000-01-01T00:00:00+00:00")) >= timedelta(minutes=10):
        call("PATCH", f"/issues/{issue}", {"description": "\n".join(lines),
                                           "status": "todo", "assigneeAgentId": CEO_ID})  # keep it open for the CEO
        state["last_update"] = now.isoformat()
    wake = None
    if changed and level != "tugadi":
        wake = f"Limit holati o'zgardi: {advice}"
    elif level in ("tezlashtir", "meyorida") and stalled(runs, now, issue):
        wake = ("Ish to'xtab qoldi: 30 daqiqadan beri hech bir agent ishlamayapti, lekin ochiq vazifalar va limit bor. "
                "Sababini toping (xato, bloklangan yoki bekor qilingan vazifa, noaniq ko'rsatma) va ishni qayta yo'lga qo'ying.")
    if wake and now - ts(state.get("last_wake", "2000-01-01T00:00:00+00:00")) >= WAKE_GAP:
        call("POST", f"/issues/{issue}/comments", {"body": wake, "resume": True})
        state["last_wake"] = now.isoformat()
    state["level"] = level
    json.dump(state, open(STATE, "w"), indent=2)
    print(f"[{local(now)}] {level}: {used:.0f}/{TARGET:.0f} (track {on_track:.0f}), {remaining:.0f} left in {mins:.0f} min, "
          f"suggest {par} agents, resets {reset}", flush=True)


def self_test():
    now = datetime(2026, 11, 25, 6, 0, tzinfo=timezone.utc)
    run = lambda mins, out=20_000, model="claude-sonnet-5-5": {"createdAt": (now - timedelta(minutes=mins)).isoformat(),
        "inputTokens": 0, "cachedInputTokens": 0, "outputTokens": out, "usageJson": {"model": model}}
    assert round(units(run(1))) == 100 and round(units(run(1, model="claude-opus-5-5"))) == 167
    start = now - timedelta(hours=2.5)  # halfway -> on track = TARGET / 2
    n = lambda share: int(TARGET * share / 100)  # number of 100-unit runs for a share of TARGET
    assert assess([run(10)] * n(0.10), now, start, None)[0] == "tezlashtir"    # far behind
    assert assess([run(10)] * n(0.50), now, start, None)[0] == "meyorida"
    assert assess([run(10)] * n(0.70), now, start, None)[0] == "sekinlashtir"  # ahead
    assert assess([run(10)] * n(0.95), now, start, None)[0] == "oxirgi"        # under 10% left
    assert assess([], now, start, now + timedelta(minutes=30))[0] == "tugadi"
    late = now - timedelta(hours=4)  # 1 hour left, only 500 used -> catch up with more agents
    assert assess([run(10)] * 5, now, late, None)[5] >= 2
    print("self-test ok")


if __name__ == "__main__":
    if "--test" in sys.argv:
        self_test()
    elif "--once" in sys.argv:
        check()
    else:
        while True:
            try:
                check()
            except (urllib.error.URLError, OSError, ValueError, KeyError) as e:
                print(f"limit check failed (will retry): {e}", flush=True)
            time.sleep(120)
