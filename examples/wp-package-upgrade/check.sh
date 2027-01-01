#!/bin/bash
# Run from the Nextweb folder.
# Usage: bash wp-package-upgrade/check.sh <site> <site-url-with-trailing-slash>
set -uo pipefail
if [ "$#" -ne 2 ]; then
  echo "usage: bash wp-package-upgrade/check.sh <site> <site-url/>" >&2
  exit 1
fi
site=$1
url=$2
w="nextweb_server/sites/$site/wordpress"
here=$(cd "$(dirname "$0")" && pwd)

html=$(curl -s "$url")
case "$html" in
  *"custom footer before upgrade"*) echo "home: custom footer present" ;;
  *) echo "home: custom footer missing" ;;
esac
echo "posts:"
curl -s "${url}index.php?rest_route=/wp/v2/posts&_fields=id,title"; echo
if curl -s "$url"'wp-content/uploads/nim-upgrade-marker.txt' | cmp -s - "$here/nim-upgrade-marker.txt"; then
  echo "upload: present and unchanged"
else
  echo "upload: missing or changed"
fi
(cd "$w" && sha256sum wp-config.php wp-content/mu-plugins/nim-upgrade-marker.php wp-content/uploads/nim-upgrade-marker.txt readme.html)
for dir in wp-includes/build wp-includes/css/dist wp-includes/js/dist; do
  if [ -e "$w/$dir" ]; then echo "$dir: present"; else echo "$dir: absent"; fi
done
