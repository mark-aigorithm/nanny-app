# The password is generated into Parameter Store, then read back from there for
# both RDS and DATABASE_URL. None of the three is written to the Terraform state.

ephemeral "random_password" "database" {
  length  = 40
  special = false # goes into a URL
}

resource "aws_ssm_parameter" "database_password" {
  name             = "${local.secret_prefix}/DATABASE_PASSWORD"
  type             = "SecureString"
  value_wo         = ephemeral.random_password.database.result
  value_wo_version = var.db_password_version
}

ephemeral "aws_ssm_parameter" "database_password" {
  arn = aws_ssm_parameter.database_password.arn
}

resource "aws_db_subnet_group" "main" {
  name       = local.name
  subnet_ids = aws_subnet.database[*].id
}

resource "aws_db_instance" "main" {
  identifier     = local.name
  engine         = "postgres"
  engine_version = var.db_major_version
  instance_class = var.db_instance_class

  # Fail loudly at end of standard support instead of billing for extended support.
  engine_lifecycle_support = "open-source-rds-extended-support-disabled"

  storage_type          = "gp3"
  allocated_storage     = 20
  max_allocated_storage = 100
  storage_encrypted     = true

  db_name             = "nannyapp"
  username            = "nannyapp"
  password_wo         = ephemeral.aws_ssm_parameter.database_password.value
  password_wo_version = var.db_password_version

  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [aws_security_group.database.id]
  publicly_accessible    = false

  backup_retention_period   = 7
  copy_tags_to_snapshot     = true
  deletion_protection       = true
  skip_final_snapshot       = false
  final_snapshot_identifier = "${local.name}-final"
}

resource "aws_ssm_parameter" "database_url" {
  name             = "${local.secret_prefix}/DATABASE_URL"
  type             = "SecureString"
  value_wo         = "postgresql://${aws_db_instance.main.username}:${ephemeral.aws_ssm_parameter.database_password.value}@${aws_db_instance.main.endpoint}/${aws_db_instance.main.db_name}?sslmode=require"
  value_wo_version = var.db_password_version
}
