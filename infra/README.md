# AWS infrastructure (Terraform)

The launch setup from the hosting proposal. **Not deployed yet**: production still runs on Vercel
and Neon. The code is checked offline (see "Checks") and has never been applied to a real account.

| Piece | Service |
|---|---|
| Backend API | ECS Express Mode on Fargate, ARM, 0.5 vCPU / 1 GB, HTTPS load balancer included |
| Database | RDS PostgreSQL 17 `db.t4g.small`, 20 GB, private, 7 days of backups |
| Admin console | S3 + CloudFront |
| Secrets | SSM Parameter Store (free; read by ECS at start-up) |

Photos and ID documents stay on Firebase Storage. Moving them needs mobile and admin changes, so it
is a separate project.

**Cost:** about $56/month with the database reserved, $62 without, plus about $11 for public IPv4
addresses (two on the load balancer, one per task) that the proposal left out, plus logs.

## First deployment

You need Terraform 1.11+, Docker with buildx, the AWS CLI v2 logged in to the account
(`aws sts get-caller-identity`), Node 24 and pnpm. Run everything from `infra/`.

1. **State bucket** (once per account):

   ```bash
   account=$(aws sts get-caller-identity --query Account --output text)
   aws s3api create-bucket --bucket nanny-app-tfstate-$account --region us-east-1
   aws s3api put-bucket-versioning --bucket nanny-app-tfstate-$account --versioning-configuration Status=Enabled
   cp backend.hcl.example backend.hcl            # put the account id in
   terraform init -backend-config=backend.hcl
   ```

2. **Base infrastructure.** Fill in `terraform.tfvars` from the example, leave
   `deploy_service = false`, then `terraform apply`. The database takes about 10 minutes.

3. **Secrets**, for every name in `app_secrets`. Take the values from the Vercel project; a local
   `.env` may hold different ones.

   ```bash
   scripts/put-secrets.sh <env-file> FIREBASE_PRIVATE_KEY GMAIL_APP_PASSWORD PAYMOB_SECRET_KEY PAYMOB_HMAC_SECRET
   ```

4. **Copy the data** (see "Cutover" for the timing). Put the Neon address in an env file as
   `SOURCE_DATABASE_URL`, using the **direct** host, without `-pooler`:

   ```bash
   scripts/put-secrets.sh <env-file> SOURCE_DATABASE_URL
   scripts/run-task.sh db-copy
   ```

   It refuses a target that already has tables, and compares row counts at the end.

5. **API.** Set `deploy_service = true`, then `scripts/deploy.sh`. It builds and pushes the images,
   applies migrations and rolls out the service. Check `curl $(terraform output -raw api_url)/health`.

6. **Payments.** Set `PUBLIC_API_URL` in `terraform.tfvars` to `terraform output -raw api_url` and run
   `scripts/deploy.sh` again. Paymob stays off until this is set.

7. **Admin console:** `scripts/deploy-admin.sh`, with `VITE_GOOGLE_MAPS_API_KEY` set as it is on
   Vercel. Add the CloudFront host to Firebase Auth → Settings → Authorized domains.

8. **Reserve the database** once the size has proved right: RDS console → Reserved instances,
   `db.t4g.small`, PostgreSQL, 1 year, no upfront. It can't be cancelled, so it isn't in Terraform.

After that, a backend release is `scripts/deploy.sh` and an admin release is `scripts/deploy-admin.sh`.
A plain `terraform apply` needs the running tag: `terraform apply -var image_tag=<tag>`.

## Cutover

- **Decide on a custom domain first.** The API address is compiled into the mobile app. A domain you
  own means the next move doesn't need an app release. Express Mode takes one through the load
  balancer listener ([AWS guide](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/express-service-advanced-customization.html));
  that is not in this code.
- **Installed apps keep calling Vercel** until they update. Vercel and AWS must therefore not write to
  different databases. Either have Vercel forward every request to the new API (a rewrite in
  `apps/backend/vercel.json`), or keep it off during the copy and use the force-update screen.
- **Stop writes while copying.** Anything written to Neon after `db-copy` starts is lost.
- **Payment reconciliation starts running.** It never has on Vercel. On its first pass it works
  through every payment still `PENDING` with a due check, and can settle or fail old ones and notify
  people. Review those rows before step 6.

## Before raising `api_max_tasks`

It is 1 on purpose. Each task runs the payment and extension sweeps every 15 and 30 seconds. The
capture functions in `paymob.service.ts` read a payment as `PENDING` and then update it without
re-checking, so two overlapping runs can both proceed; the second finds the booking confirmed and
reports it as paid twice. Make that update conditional, or let only one task sweep, first. A release
also overlaps two tasks briefly, and a webhook can overlap a sweep, so this is worth fixing anyway.

## Checks

None of these need an account; CI runs them on pull requests.

```bash
terraform fmt -check -recursive
terraform init -backend=false
terraform validate
terraform test
```

They can't prove what only AWS can answer: account quotas, IAM behaviour, and Express Mode itself.
