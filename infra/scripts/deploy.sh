#!/usr/bin/env bash
# Release the backend: build and push the images for the current commit, apply
# migrations, then roll out the API. Terraform asks before each change.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -n "$(git status --porcelain -- ../apps/backend ../packages ../pnpm-lock.yaml ../.dockerignore)" ]; then
  echo "Commit the backend changes first: images are tagged with the commit." >&2
  exit 1
fi

tag=$(git rev-parse --short=12 HEAD)
region=$(terraform output -raw region)
repo=$(terraform output -raw repository_url)
export AWS_REGION=$region AWS_PAGER=""

aws ecr get-login-password | docker login --username AWS --password-stdin "${repo%%/*}"

build() { # target platform tag
  if aws ecr describe-images --repository-name "${repo#*/}" --image-ids "imageTag=$3" >/dev/null 2>&1; then
    echo "$3 is already pushed"
    return
  fi
  docker buildx build .. -f ../apps/backend/Dockerfile --target "$1" --platform "$2" \
    --provenance=false --tag "$repo:$3" --push
}
build api linux/arm64 "$tag"
build migrate linux/amd64 "migrate-$tag"

export TF_VAR_image_tag=$tag
terraform apply -target=aws_ecs_task_definition.migrate
scripts/run-task.sh migrate
terraform apply
