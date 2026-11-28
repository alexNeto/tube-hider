#!/usr/bin/env bash
# Builds the add-on zip.
#   ./builder.sh            -> builds/tube-hider-<version>.zip
#   ./builder.sh --release  -> releases/tube-hider-<version>.zip
set -euo pipefail

cd "$(dirname "$0")"

command -v zip >/dev/null || { echo "zip is not installed" >&2; exit 1; }

version=$(sed -n 's/^ *"version": *"\([^"]*\)".*/\1/p' addon/manifest.json)
if [[ -z "$version" ]]; then
  echo "version not found in addon/manifest.json" >&2
  exit 1
fi

out_dir="builds"
if [[ "${1:-}" == "--release" ]]; then
  out_dir="releases"
fi

file="$out_dir/tube-hider-$version.zip"

# A release is final: bump the version instead of overwriting it.
if [[ "$out_dir" == "releases" && -e "$file" ]]; then
  echo "$file already exists, bump the version in addon/manifest.json" >&2
  exit 1
fi

mkdir -p "$out_dir"
(cd addon && zip -r -FS "../$file" ./*)

echo "$file completed!"
