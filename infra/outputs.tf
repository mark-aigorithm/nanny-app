output "api_url" {
  description = "Public HTTPS address of the API (null until deploy_service is on)."
  value       = one([for path in try(aws_ecs_express_gateway_service.api[0].ingress_paths, []) : "https://${trimprefix(path.endpoint, "https://")}" if path.access_type == "PUBLIC"])
}

output "admin_url" {
  value = "https://${aws_cloudfront_distribution.admin.domain_name}"
}

output "admin_bucket" {
  value = aws_s3_bucket.admin.id
}

output "admin_distribution_id" {
  value = aws_cloudfront_distribution.admin.id
}

output "region" {
  value = var.region
}

output "secret_prefix" {
  value = local.secret_prefix
}

output "repository_url" {
  value = aws_ecr_repository.backend.repository_url
}

output "cluster" {
  value = aws_ecs_cluster.main.name
}

output "log_group" {
  value = aws_cloudwatch_log_group.backend.name
}

output "task_network" {
  description = "Network settings for one-off tasks, in the form `aws ecs run-task` takes."
  value = jsonencode({
    awsvpcConfiguration = {
      subnets        = aws_subnet.public[*].id
      securityGroups = [aws_security_group.api.id]
      assignPublicIp = "ENABLED"
    }
  })
}
