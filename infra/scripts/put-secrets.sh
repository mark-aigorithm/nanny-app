#!/usr/bin/env bash
# Copy secrets from an env file into Parameter Store:
#   scripts/put-secrets.sh ../apps/backend/.env FIREBASE_PRIVATE_KEY GMAIL_APP_PASSWORD
# Values never appear on a command line or on screen.
set -euo pipefail
file=$(realpath "${1:?usage: put-secrets.sh <env-file> NAME...}")
shift
[ $# -gt 0 ] || { echo "Name at least one variable." >&2; exit 1; }
cd "$(dirname "$0")/.."

prefix=$(terraform output -raw secret_prefix)
AWS_REGION=$(terraform output -raw region)
export AWS_REGION AWS_PAGER=""

# A file, not a pipe: the AWS CLI reads --cli-input-json twice. mktemp makes it
# readable by you only.
request=$(mktemp)
trap 'rm -f "$request"' EXIT

for name in "$@"; do
  node -e '
    const [file, name, prefix] = process.argv.slice(1);
    const value = require("node:util").parseEnv(require("node:fs").readFileSync(file, "utf8"))[name];
    if (!value) { console.error(`${name} is not set in ${file}`); process.exit(1); }
    console.log(JSON.stringify({ Name: `${prefix}/${name}`, Value: value, Type: "SecureString", Overwrite: true }));
  ' "$file" "$name" "$prefix" >"$request"
  aws ssm put-parameter --cli-input-json "file://$request" >/dev/null
  echo "Stored $name"
done
