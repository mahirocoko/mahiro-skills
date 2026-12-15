# Derived retrospective metrics

Run the following from the target checkout only when metric writes are in scope. After writing the retrospective, run the same block again to include it. If a command fails, label the missing source; do not interpret an older snapshot as this run.

```bash
REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
AGENT_STATE_DIR="${AGENT_STATE_DIR:-$REPO_ROOT/.agent-state}"
mkdir -p "$AGENT_STATE_DIR/metrics"
export AGENT_STATE_DIR
export CURRENT_BRANCH="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || printf 'unknown')"
export MODIFIED_FILES_COUNT="$(git status --short 2>/dev/null | wc -l | tr -d ' ')"
python3 - <<'PY'
import json
import os
import subprocess
from collections import Counter
from datetime import date, datetime, timedelta
from pathlib import Path

agent_state_dir = Path(os.environ["AGENT_STATE_DIR"])
retros_root = agent_state_dir / "memory" / "retrospectives"
metrics_dir = agent_state_dir / "metrics"
metrics_dir.mkdir(parents=True, exist_ok=True)

retro_files = sorted(retros_root.glob("*/*/*.md")) if retros_root.exists() else []
counts_by_day = Counter()

for path in retro_files:
    try:
        counts_by_day[date.fromisoformat(f"{path.parts[-3]}-{path.parts[-2]}")] += 1
    except Exception:
        continue

today = datetime.now().date()
total_sessions = sum(counts_by_day.values())
today_sessions = counts_by_day.get(today, 0)
active_days = len(counts_by_day)

streak_days = 0
cursor = today
while counts_by_day.get(cursor, 0) > 0:
    streak_days += 1
    cursor -= timedelta(days=1)

last7 = sum(counts_by_day.get(today - timedelta(days=i), 0) for i in range(7))
prev7 = sum(counts_by_day.get(today - timedelta(days=i), 0) for i in range(7, 14))
if prev7 == 0:
    week_change_pct = None  # No baseline for a percentage change.
else:
    week_change_pct = round(((last7 - prev7) / prev7) * 100, 1)

branch = os.environ.get("CURRENT_BRANCH", "unknown")
modified_files = int(os.environ.get("MODIFIED_FILES_COUNT", "0") or "0")

try:
    recent_commits = int(
        subprocess.check_output(
            ["git", "rev-list", "--count", "--since=30.days", "HEAD"],
            text=True,
            stderr=subprocess.DEVNULL,
        ).strip()
        or "0"
    )
except Exception:
    recent_commits = None

if today_sessions <= 1:
    current_session_size = "small"
elif today_sessions <= 3:
    current_session_size = "medium"
else:
    current_session_size = "large"

generated_at = datetime.now().isoformat(timespec="seconds")

project_payload = {
    "generatedAt": generated_at,
    "source": "rrr-derived",
    "totalSessions": total_sessions,
    "todaySessions": today_sessions,
    "activeDays": active_days,
    "avgSessionsPerActiveDay": round(total_sessions / active_days, 2) if active_days else 0,
    "sizes": {
        "today": current_session_size,
        "thresholds": {"smallMax": 1, "mediumMax": 3, "largeMin": 4},
    },
    "branches": {
        "current": {
            "name": branch,
            "recentCommits30d": recent_commits,
        }
    },
}

heartbeat_payload = {
    "generatedAt": generated_at,
    "source": "rrr-derived",
    "streak": {"days": streak_days},
    "weekChangePct": week_change_pct,
    "today": {
        "sessions": today_sessions,
        "modifiedFiles": modified_files,
        "hasGitChanges": modified_files > 0,
    },
}

(metrics_dir / "project.json").write_text(json.dumps(project_payload, indent=2) + "\n")
(metrics_dir / "heartbeat.json").write_text(json.dumps(heartbeat_payload, indent=2) + "\n")
PY
```

These files are local derived snapshots, not canonical telemetry. Prefer metrics that can be grounded from local retrospectives and git state; do not invent message counts when the agent cannot observe them.
