#!/usr/bin/env bash
set -euo pipefail

coverage_percentage=$(LC_ALL=C awk -F: '
  /^LF:[0-9]+$/ { found += $2; found_records++ }
  /^LH:[0-9]+$/ { hit += $2; hit_records++ }
  END {
    if (found <= 0 || found_records != hit_records || hit > found) exit 1
    printf "%.2f%%", 100 * hit / found
  }
' "$1")

badge_branch=coverage-badge
badge_dir="$RUNNER_TEMP/$badge_branch"
remote_badge=$(git ls-remote --branches origin "refs/heads/$badge_branch")

if [[ -n "$remote_badge" ]]; then
  git fetch --depth=1 origin "refs/heads/$badge_branch"
  last_run=$(git show FETCH_HEAD:run-number)
  # A rerun of an older workflow must not replace newer coverage.
  if (( GITHUB_RUN_NUMBER < last_run )); then
    exit 0
  fi
  git worktree add --detach "$badge_dir" FETCH_HEAD
else
  git worktree add --orphan -b "$badge_branch" "$badge_dir"
fi

printf '{"schemaVersion":1,"label":"coverage","message":"%s","color":"blue"}\n' \
  "$coverage_percentage" > "$badge_dir/coverage.json"
printf '%s\n' "$GITHUB_RUN_NUMBER" > "$badge_dir/run-number"

git -C "$badge_dir" add coverage.json run-number
if git -C "$badge_dir" diff --cached --quiet; then
  exit 0
fi

git -C "$badge_dir" -c user.name='github-actions[bot]' \
  -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
  commit -m 'Update the coverage badge'
badge_commit=$(git -C "$badge_dir" rev-parse HEAD)
git push origin "$badge_commit:refs/heads/$badge_branch"
