#!/usr/bin/env bash
#
# Fetches the hub's conformance suite into the gitignored .references/ directory: the conformance/
# directory of ltr8-number, the repository the ports of this library share, and its
# docs/differences.md. test/hub/ asks this library every case, and holds this port's entry among
# the differences to the cases it lists as such.
#
# It is pinned to a commit by its full SHA, never a branch or a tag: the cases this library is held
# to change with a deliberate commit here and with nothing else.
#
# Idempotent: re-running fetches only what changed. Pass --force to fetch from scratch.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REF_DIR="$REPO_ROOT/.references"

HUB_REPO="https://github.com/ltr8-io/ltr8-number"
HUB_PIN="2d0f2c2eb0bfdc4a25a1a9d7f129d00ee0328af4"

if [ "${1:-}" = "--force" ]; then
  echo "==> --force: removing $REF_DIR"
  rm -rf "$REF_DIR"
fi

# fetch_pinned <dir> <url> <commit> <path>...
# Shallow-fetches exactly one commit into a checkout at <dir> that holds the paths given alone:
# what else the repository holds is its own instructions and tools, and a copy of them inside this
# tree would be read as this repository's.
fetch_pinned() {
  local dir="$1" url="$2" ref="$3"
  shift 3
  local path="$REF_DIR/$dir"
  mkdir -p "$(dirname "$path")"

  if [ ! -d "$path/.git" ]; then
    echo "==> cloning $dir"
    rm -rf "$path"
    git init --quiet "$path"
    git -C "$path" remote add origin "$url"
  fi
  # Set each time, so that a checkout made before a path was added holds it too.
  git -C "$path" sparse-checkout set --no-cone "$@"

  local head
  head="$(git -C "$path" rev-parse --verify --quiet HEAD || true)"
  if [ -n "$head" ] && [ "$head" = "$(git -C "$path" rev-parse --verify --quiet "$ref^{commit}" || true)" ]; then
    echo "==> $dir already at $ref"
  else
    echo "==> fetching $dir @ $ref"
    git -C "$path" fetch --depth 1 --quiet origin "$ref"
    git -C "$path" checkout --quiet --detach FETCH_HEAD
    echo "    $dir -> $(git -C "$path" rev-parse --short HEAD)"
  fi
  # The commit checked out, beside the cases, which test/hub/ holds to the pin its adapter states.
  git -C "$path" rev-parse HEAD >"$path/PIN"
}

fetch_pinned hubs/ltr8-number "$HUB_REPO" "$HUB_PIN" /conformance/ /docs/differences.md

echo
echo "References ready in .references/"
