# The backend on ECS Express Mode, which creates and owns the HTTPS load
# balancer, target groups, autoscaling and canary deployments.

data "aws_caller_identity" "current" {}

locals {
  api_port          = 3000
  secret_prefix     = "/${local.name}"
  secret_arn_prefix = "arn:aws:ssm:${var.region}:${data.aws_caller_identity.current.account_id}:parameter${local.secret_prefix}"

  api_environment = merge(var.app_environment, {
    NODE_ENV = "production"
    PORT     = tostring(local.api_port)
  })
  api_secrets = merge(
    { for name in var.app_secrets : name => "${local.secret_arn_prefix}/${name}" },
    { DATABASE_URL = aws_ssm_parameter.database_url.arn },
  )
}

resource "aws_ecr_repository" "backend" {
  name                 = "nanny-app/backend"
  image_tag_mutability = "IMMUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }
}

resource "aws_ecr_lifecycle_policy" "backend" {
  repository = aws_ecr_repository.backend.name
  policy = jsonencode({
    rules = [{
      rulePriority = 1
      description  = "Keep the last 10 releases (an API and a migrate image each)"
      selection    = { tagStatus = "any", countType = "imageCountMoreThan", countNumber = 20 }
      action       = { type = "expire" }
    }]
  })
}

resource "aws_cloudwatch_log_group" "backend" {
  name              = "/ecs/${local.name}"
  retention_in_days = 30
}

resource "aws_ecs_cluster" "main" {
  name = local.name
}

# --- IAM -------------------------------------------------------------------------

# Used by ECS to pull the image, write logs and read the secrets at start-up.
resource "aws_iam_role" "execution" {
  name = "${local.name}-ecs-execution"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRole"
      Principal = { Service = "ecs-tasks.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "execution" {
  role       = aws_iam_role.execution.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

resource "aws_iam_role_policy" "read_secrets" {
  name = "read-secrets"
  role = aws_iam_role.execution.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = "ssm:GetParameters"
      Resource = "${local.secret_arn_prefix}/*"
    }]
  })
}

# Used by Express Mode to manage the load balancer, certificate and autoscaling.
resource "aws_iam_role" "infrastructure" {
  name = "${local.name}-ecs-infrastructure"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRole"
      Principal = { Service = "ecs.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "infrastructure" {
  role       = aws_iam_role.infrastructure.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSInfrastructureRoleforExpressGatewayServices"
}

# --- Service ---------------------------------------------------------------------

resource "aws_ecs_express_gateway_service" "api" {
  count = var.deploy_service ? 1 : 0

  service_name            = "${local.name}-api"
  cluster                 = aws_ecs_cluster.main.name
  execution_role_arn      = aws_iam_role.execution.arn
  infrastructure_role_arn = aws_iam_role.infrastructure.arn

  cpu               = tostring(var.api_cpu)
  memory            = tostring(var.api_memory)
  cpu_architecture  = "ARM64"
  health_check_path = "/health"

  # A failed deployment fails the apply instead of being reported as a success.
  wait_for_steady_state = true

  network_configuration = [{
    subnets         = aws_subnet.public[*].id
    security_groups = [aws_security_group.api.id]
  }]

  scaling_target = [{
    auto_scaling_metric       = "AVERAGE_CPU"
    auto_scaling_target_value = 60
    min_task_count            = 1
    max_task_count            = var.api_max_tasks
  }]

  primary_container {
    image          = "${aws_ecr_repository.backend.repository_url}:${var.image_tag}"
    container_port = local.api_port

    aws_logs_configuration = [{
      log_group         = aws_cloudwatch_log_group.backend.name
      log_stream_prefix = "api"
    }]

    dynamic "environment" {
      for_each = local.api_environment
      content {
        name  = environment.key
        value = environment.value
      }
    }

    dynamic "secret" {
      for_each = local.api_secrets
      content {
        name       = secret.key
        value_from = secret.value
      }
    }
  }

  # Without the policies ECS can neither create the service nor finish deleting it.
  depends_on = [
    aws_iam_role_policy.read_secrets,
    aws_iam_role_policy_attachment.execution,
    aws_iam_role_policy_attachment.infrastructure,
    aws_route_table_association.public,
  ]
}
