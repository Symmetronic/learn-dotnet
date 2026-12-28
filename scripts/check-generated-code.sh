#!/bin/sh
set -eu

readonly OPENAPI_DIRECTORY="backend/openapi"
readonly COMMITTED="$(mktemp -d)"

trap 'rm -rf "$COMMITTED"' EXIT

cp -R "$OPENAPI_DIRECTORY/." "$COMMITTED"
npm run generate

if ! diff -r "$COMMITTED" "$OPENAPI_DIRECTORY" >&2; then
  echo "The OpenAPI description was out of date. npm run generate has updated it: review and commit the changes." >&2
  exit 1
fi
