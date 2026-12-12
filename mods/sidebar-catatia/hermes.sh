#!/bin/sh
# A Hermes agent's own subagents (delegate_task), one line each, tab-separated like
# codex.sh: kind, id, what it is, when it started (seconds), "subagent" while it runs
# or "done" just after.
#
# Hermes keeps them in ~/.hermes/state.db (SQLite): a delegation row per delegate_task
# call, its goals in task_json, its parent session owning the folder it was started in.
# Only the last two minutes of finished ones are shown, so a row does not linger.
DIR="$1"
AGENT_PID="$2"   # the Hermes process that runs the session this row is for, when known
DB="${HERMES_HOME:-$HOME/.hermes}/state.db"
[ -n "$DIR" ] && [ -f "$DB" ] || exit 0
command -v python3 >/dev/null 2>&1 || exit 0
exec python3 - "$DB" "$DIR" "${AGENT_PID:-}" <<'PY'
import json, os, sqlite3, sys, time

db, d, want = sys.argv[1], sys.argv[2].rstrip("/"), (sys.argv[3] or "").strip()
now = time.time()
try:
    con = sqlite3.connect("file:%s?mode=ro" % db, uri=True, timeout=2)
    # The owning process is exact: two sessions in one folder would otherwise both
    # claim the same subagents. Only when it is unknown does the folder decide.
    if want.isdigit():
        rows = list(con.execute(
            """select delegation_id, state, dispatched_at, completed_at, task_json
                 from async_delegations
                where owner_pid = ?
                  and state not in ('failed', 'cancelled')
                order by dispatched_at desc limit 20""", (int(want),)))
    else:
        rows = list(con.execute(
            """select d.delegation_id, d.state, d.dispatched_at, d.completed_at, d.task_json
                 from async_delegations d
                 join sessions s on s.id = d.parent_session_id
                where rtrim(s.cwd, '/') = ?
                  and (s.ended_at is null or s.ended_at > ?)
                  and d.state not in ('failed', 'cancelled')
                order by d.dispatched_at desc limit 20""",
            (d, now - 900)))
except Exception:
    sys.exit(0)

for did, state, at, done, tj in rows:
    if state == "completed" and (not done or now - done > 120):
        continue
    try:
        t = json.loads(tj or "{}")
    except Exception:
        continue
    goals = t.get("goals") or ([t["goal"]] if t.get("goal") else [])
    for i, g in enumerate(goals):
        g = " ".join((g or "").split())[:80]
        log = os.path.join(os.path.expanduser("~"), ".hermes", "cache", "delegation", "live", did, "task-%d.log" % i)
        print("csub\t%s#%d\t%s\t%d\t%s\t%s" % (did, i, g, int(at or now),
              "done" if state == "completed" else "subagent", log))
PY
