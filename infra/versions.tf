terraform {
  # 1.11 is the first version with write-only arguments, which keep the database
  # password out of the state file.
  required_version = ">= 1.11"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.7"
    }
  }

  # Configured at init: terraform init -backend-config=backend.hcl
  backend "s3" {}
}

provider "aws" {
  region = var.region

  default_tags {
    tags = {
      Project     = "nanny-app"
      Environment = var.environment
      ManagedBy   = "terraform"
    }
  }
}
