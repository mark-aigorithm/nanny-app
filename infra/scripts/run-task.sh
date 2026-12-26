#!/usr/bin/env bash
# Run a one-off task to completion: scripts/run-task.sh migrate|db-copy
set -euo pipefail
cd "$(dirname "$0")/.."

task=${1:?usage: run-task.sh migrate|db-copy}
region=$(terraform output -raw region)
cluster=$(terraform output -raw cluster)
export AWS_REGION=$region AWS_PAGER=""

result=$(aws ecs run-task --cluster "$cluster" --launch-type FARGATE \
  --task-definition "$cluster-$task" \
  --network-configuration "$(terraform output -raw task_network)" \
  --query '[tasks[0].taskArn, failures[0].reason]' --output text)
read -r arn failure <<<"$result"
if [ "$arn" = "None" ]; then
  echo "Could not start $task: $failure" >&2
  exit 1
fi

echo "Running $task ($arn)"
until [ "$(aws ecs describe-tasks --cluster "$cluster" --tasks "$arn" --query 'tasks[0].lastStatus' --output text)" = "STOPPED" ]; do
  sleep 5
done

aws logs get-log-events --log-group-name "$(terraform output -raw log_group)" \
  --log-stream-name "$task/$task/${arn##*/}" --start-from-head \
  --query 'events[].[message]' --output text || true

result=$(aws ecs describe-tasks --cluster "$cluster" --tasks "$arn" \
  --query 'tasks[0].[containers[0].exitCode, stoppedReason]' --output text)
read -r code reason <<<"$result"
if [ "$code" != "0" ]; then
  echo "$task failed (exit code $code): $reason" >&2
  exit 1
fi
echo "$task finished."
