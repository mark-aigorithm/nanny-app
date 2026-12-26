# One-off tasks, started by scripts/run-task.sh. They run inside the VPC because
# the database is not reachable from outside it. They cost nothing while idle.

locals {
  task_logs = {
    logDriver = "awslogs"
    options = {
      "awslogs-group"  = aws_cloudwatch_log_group.backend.name
      "awslogs-region" = var.region
    }
  }
}

# Applies Prisma migrations. scripts/deploy.sh runs it before every release.
resource "aws_ecs_task_definition" "migrate" {
  count = var.image_tag == "" ? 0 : 1

  family                   = "${local.name}-migrate"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 256
  memory                   = 1024
  execution_role_arn       = aws_iam_role.execution.arn

  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "X86_64"
  }

  container_definitions = jsonencode([{
    name      = "migrate"
    image     = "${aws_ecr_repository.backend.repository_url}:migrate-${var.image_tag}"
    essential = true
    secrets   = [{ name = "DATABASE_URL", valueFrom = aws_ssm_parameter.database_url.arn }]
    logConfiguration = merge(local.task_logs, {
      options = merge(local.task_logs.options, { "awslogs-stream-prefix" = "migrate" })
    })
  }])
}

# Copies the Neon database into the empty RDS one, all or nothing. Used once, at
# cutover. Needs the SOURCE_DATABASE_URL secret.
resource "aws_ecs_task_definition" "db_copy" {
  family                   = "${local.name}-db-copy"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 512
  memory                   = 1024
  execution_role_arn       = aws_iam_role.execution.arn

  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "ARM64"
  }

  container_definitions = jsonencode([{
    name       = "db-copy"
    image      = "public.ecr.aws/docker/library/postgres:${var.db_major_version}"
    essential  = true
    entryPoint = ["bash", "-c"]
    command    = [file("${path.module}/scripts/db-copy.sh")]
    secrets = [
      { name = "SOURCE_DATABASE_URL", valueFrom = "${local.secret_arn_prefix}/SOURCE_DATABASE_URL" },
      { name = "DATABASE_URL", valueFrom = aws_ssm_parameter.database_url.arn },
    ]
    logConfiguration = merge(local.task_logs, {
      options = merge(local.task_logs.options, { "awslogs-stream-prefix" = "db-copy" })
    })
  }])
}
