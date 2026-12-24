#!/usr/bin/env bash
# Installs the Playwright browsers named as arguments, with their system packages.
#
# WebKit needs about 140 MB of packages. The runners' default Ubuntu mirror sometimes serves them at
# 50 kB/s, and apt waits, for up to an hour. So this downloads them first, under a time limit, and
# moves to Ubuntu's own archive when the mirror is too slow. Only the download has a limit: stopping
# apt while it installs could leave a package half set up.
set -euo pipefail

# Seconds for each of the two downloads below. Together they normally take under 20.
limit=60
archives="$HOME/.cache/playwright-apt"

sudo mkdir -p "$archives/partial"
printf '%s\n' "Dir::Cache::archives \"$archives\";" 'APT::Keep-Downloaded-Packages "true";' |
  sudo tee /etc/apt/apt.conf.d/99playwright > /dev/null

download() {
  local missing

  sudo timeout "$limit" apt-get update || return 1
  # It exits with 1 when packages are missing, and lists each on an indented line.
  missing=$(pnpm exec playwright install-deps --dry-run "$@" | sed -n 's/^  //p' || true)

  if [ -z "$missing" ]; then return 0; fi

  # Package names hold no spaces or globs, so splitting the list is safe.
  # shellcheck disable=SC2086
  sudo timeout "$limit" apt-get install -y --download-only --no-install-recommends $missing
}

if ! download "$@"; then
  echo "::notice::The Ubuntu mirror was too slow. Using archive.ubuntu.com instead."
  sudo sed -i '/azure\.archive\.ubuntu\.com/d' /etc/apt/apt-mirrors.txt
  # Whatever this leaves out, the install below downloads.
  limit=240
  download "$@" || true
fi

pnpm exec playwright install --with-deps "$@"

# The cache step runs as this user, who cannot read apt's own folder.
sudo rm -rf "$archives/partial" "$archives/lock"
sudo chown -R "$(id -u):$(id -g)" "$archives"
