#!/bin/bash
# Run from the Nextweb folder containing this example as wp-shared-theme/.
# Usage: bash wp-shared-theme/sync-theme.sh wpthemea wpthemeb
set -euo pipefail
if [ "$#" -eq 0 ]; then
  echo "usage: bash wp-shared-theme/sync-theme.sh <site>..." >&2
  exit 1
fi
here=$(cd "$(dirname "$0")" && pwd)
for site in "$@"; do
  dest="nextweb_server/sites/$site/wordpress/wp-content/themes/nim-shared"
  if [ -L "$dest" ]; then
    echo "$dest is a symlink; replace it with a real directory first" >&2
    exit 1
  fi
  mkdir -p "$dest"
  cp "$here/nim-shared/"* "$dest/"
done
