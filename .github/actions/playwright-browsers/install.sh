#!/usr/bin/env bash
# Installs $BROWSERS, separated by spaces, and their system packages. With CACHED=true the packages
# come from the restored folder and nothing is downloaded.
set -euo pipefail

packages="$HOME/.cache/playwright-packages"
archives=/var/cache/apt/archives
read -ra browsers <<< "$BROWSERS"

if [ "${CACHED:-}" = true ]; then
  shopt -s nullglob
  debs=("$packages"/*.deb)

  if [ ${#debs[@]} -eq 0 ] ||
    sudo apt-get install -y --no-download --no-install-recommends "${debs[@]}"; then
    # Finds the restored browsers and downloads nothing, unless one is missing.
    pnpm exec playwright install "${browsers[@]}"
    exit 0
  fi

  echo "::warning::The cached packages did not install, so they are downloaded again."
fi

echo 'APT::Keep-Downloaded-Packages "true";' | sudo tee /etc/apt/apt.conf.d/99-keep-packages > /dev/null
sudo rm -f "$archives"/*.deb

# A try that takes 4 minutes is on a slow mirror. The next one keeps what was downloaded and leaves
# out Azure's mirror, so it goes to Ubuntu's own.
for try in 1 2 3; do
  if sudo env "PATH=$PATH" timeout --kill-after=10 240 \
    node node_modules/@playwright/test/cli.js install-deps "${browsers[@]}"; then
    break
  fi

  if [ "$try" = 3 ]; then
    echo "::error::The system packages for $BROWSERS did not install in 3 tries."
    exit 1
  fi

  echo "::warning::Try $try to install the system packages failed or took 4 minutes."
  sudo dpkg --configure -a
  if [ -f /etc/apt/apt-mirrors.txt ]; then sudo sed -i '/azure/d' /etc/apt/apt-mirrors.txt; fi
done

mkdir -p "$packages"
find "$archives" -maxdepth 1 -name '*.deb' -exec cp {} "$packages" \;
pnpm exec playwright install "${browsers[@]}"
