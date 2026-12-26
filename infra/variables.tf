variable "region" {
  description = "AWS region. The proposal is priced for us-east-1."
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Environment name, used in resource names."
  type        = string
  default     = "prod"
}

# --- Backend API ---------------------------------------------------------------

variable "deploy_service" {
  description = "Create the API service. Leave false until an image is pushed and the secrets exist."
  type        = bool
  default     = false
}

variable "image_tag" {
  description = "Image tag to run. scripts/deploy.sh passes the git commit."
  type        = string
  default     = ""

  validation {
    condition     = !var.deploy_service || var.image_tag != ""
    error_message = "deploy_service is on, so image_tag is required. Use scripts/deploy.sh, or pass the tag that is running now."
  }
}

variable "api_cpu" {
  description = "Fargate CPU units (512 = 0.5 vCPU)."
  type        = number
  default     = 512
}

variable "api_memory" {
  description = "Fargate memory in MiB."
  type        = number
  default     = 1024
}

variable "api_max_tasks" {
  description = "Autoscaling ceiling. Read \"Before raising api_max_tasks\" in the README first."
  type        = number
  default     = 1
}

variable "app_environment" {
  description = "Non-secret environment variables for the API (see apps/backend/src/lib/config.ts)."
  type        = map(string)
  default     = {}
}

variable "app_secrets" {
  description = "Names of secret environment variables. Each must exist in Parameter Store (scripts/put-secrets.sh) before the service starts."
  type        = set(string)
  default     = []
}

# --- Database ------------------------------------------------------------------

variable "db_instance_class" {
  description = "RDS instance class. db.t4g.medium is the next step up."
  type        = string
  default     = "db.t4g.small"
}

variable "db_major_version" {
  description = "PostgreSQL major version. Must match the Neon database being copied (17)."
  type        = string
  default     = "17"
}

variable "db_password_version" {
  description = "Increase by one to generate a new database password. Redeploy the API afterwards."
  type        = number
  default     = 1
}
