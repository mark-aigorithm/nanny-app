#!/usr/bin/env bash
# Build the admin console against the deployed API and publish it.
# API_URL overrides the address, e.g. once there is a custom domain.
set -euo pipefail
cd "$(dirname "$0")/.."

api_url=${API_URL:-$(terraform output -raw api_url)}
bucket=$(terraform output -raw admin_bucket)
AWS_REGION=$(terraform output -raw region)
export AWS_REGION AWS_PAGER=""

(cd .. && VITE_API_BASE_URL=$api_url pnpm --filter @nanny-app/admin build)

# Hashed files first and index.html last, so nobody gets a page whose files
# aren't there yet. Old hashed files stay for tabs that are already open.
dist=../apps/admin/dist
aws s3 sync "$dist/assets" "s3://$bucket/assets" --cache-control "public,max-age=31536000,immutable"
aws s3 sync "$dist" "s3://$bucket" --exclude "assets/*" --cache-control "no-cache"
aws cloudfront create-invalidation --distribution-id "$(terraform output -raw admin_distribution_id)" \
  --paths "/*" --query 'Invalidation.Status' --output text
echo "Published to $(terraform output -raw admin_url)"
