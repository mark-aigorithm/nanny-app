# Plans with the real AWS provider but no account or network: terraform test

provider "aws" {
  region                      = "us-east-1"
  access_key                  = "offline"
  secret_key                  = "offline"
  skip_credentials_validation = true
  skip_metadata_api_check     = true
  skip_requesting_account_id  = true
}

override_data {
  target = data.aws_availability_zones.available
  values = { names = ["us-east-1a", "us-east-1b", "us-east-1c"] }
}

override_data {
  target = data.aws_caller_identity.current
  values = { account_id = "123456789012" }
}

run "first_apply_has_no_service" {
  command = plan

  assert {
    condition     = length(aws_ecs_express_gateway_service.api) == 0 && length(aws_ecs_task_definition.migrate) == 0
    error_message = "Nothing that needs an image may exist before one is pushed."
  }
  assert {
    condition     = output.api_url == null
    error_message = "api_url should be null without a service."
  }
}

run "service_without_image_is_refused" {
  command = plan
  variables {
    deploy_service = true
  }
  expect_failures = [var.image_tag]
}

run "service" {
  command = plan
  variables {
    deploy_service  = true
    image_tag       = "abc123"
    app_environment = { FIREBASE_PROJECT_ID = "demo", NODE_ENV = "development" }
    app_secrets     = ["PAYMOB_SECRET_KEY"]
  }

  assert {
    condition     = aws_ecs_express_gateway_service.api[0].cpu_architecture == "ARM64" && aws_ecs_express_gateway_service.api[0].cpu == "512"
    error_message = "The API should run on ARM at 0.5 vCPU."
  }
  assert {
    condition     = one([for e in aws_ecs_express_gateway_service.api[0].primary_container[0].environment : e.value if e.name == "NODE_ENV"]) == "production"
    error_message = "NODE_ENV must always be production."
  }
  assert {
    condition     = one([for s in aws_ecs_express_gateway_service.api[0].primary_container[0].secret : s.value_from if s.name == "PAYMOB_SECRET_KEY"]) == "arn:aws:ssm:us-east-1:123456789012:parameter/nanny-app-prod/PAYMOB_SECRET_KEY"
    error_message = "Secrets must come from Parameter Store."
  }
  assert {
    condition     = one(aws_ecs_express_gateway_service.api[0].scaling_target).max_task_count == 1
    error_message = "Default to one task: the payment sweep is not safe to run twice (see README)."
  }
}

run "database_is_private_and_protected" {
  command = plan

  assert {
    condition     = !aws_db_instance.main.publicly_accessible && aws_db_instance.main.deletion_protection && aws_db_instance.main.storage_encrypted && !aws_db_instance.main.skip_final_snapshot
    error_message = "The database must be private, encrypted and protected from deletion."
  }
}
