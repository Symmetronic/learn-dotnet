#!/bin/sh
set -e

restore_dotnet_packages() {
  if [ -f backend/App.slnx ]; then
    (cd backend && dotnet tool restore && dotnet restore --locked-mode)
  fi
}

sudo /usr/local/bin/init-firewall.sh
npm ci
restore_dotnet_packages
npm run prepare
