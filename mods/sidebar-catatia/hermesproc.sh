#!/bin/sh
# A Hermes agent's running background commands and cron runs, one line each,
# tab-separated like codex.sh: kind, id, what it is, when it started (seconds),
# a detail, and the log a click should open.
#
#   cshell   a background command it started (bash block, build, test run): id is
#            its process id, so the row can end it.
#   cronrun  a cron job's run in progress: id is the runner's process id.
#
# Running only: a finished one is already reported in the conversation, and a
# list of history here would bury what is happening now.
DIR="$1"
HOME_DIR="${HERMES_HOME:-$HOME/.hermes}"
[ -n "$DIR" ] && [ -f "$HOME_DIR/processes.json" ] || exit 0
command -v python3 >/dev/null 2>&1 || exit 0
exec python3 - "$HOME_DIR" "$DIR" <<'PY'
import json, os, sqlite3, sys, time

home, d = sys.argv[1], sys.argv[2].rstrip("/")
now = time.time()
# The folder must be the one it was started in, exactly: a prefix rule put a
# subfolder's process under the parent's agent too (and home is a prefix of
# everything, so every process on the machine showed there).
under = lambda p: (p or "").rstrip("/") == d


def out(*cols):
    print("\t".join("" if c is None else str(c) for c in cols))


# Background commands Hermes is still running in this folder.
try:
    procs = json.load(open(os.path.join(home, "processes.json")))
except Exception:
    procs = []
for p in procs if isinstance(procs, list) else []:
    if (p.get("status") or "running") not in ("running", "started"):
        continue
    if not under(p.get("cwd")):
        continue
    pid = p.get("pid")
    cmd = " ".join((p.get("command") or "").split())
    if not pid or not cmd:
        continue
    out("cshell", pid, cmd[:90], int(float(p.get("started_at") or now)), "", "")

# Cron runs in progress (cron/executions.db), for this folder or for all of them
# (a job's own folder is not always the one the session was started in).
db = os.path.join(home, "cron", "executions.db")
if os.path.exists(db):
    try:
        con = sqlite3.connect("file:%s?mode=ro" % db, uri=True, timeout=2)
        for job, status, pid, started in con.execute(
                """select job_id, status, pid, started_at from executions
                    where status in ('claimed', 'running') order by rowid desc limit 8"""):
            if not pid:
                continue
            began = now
            try:
                began = float(started) if started else now
            except Exception:
                pass
            out("cronrun", pid, ("cron " + job)[:90], int(began), status, "")
    except Exception:
        pass
PY
