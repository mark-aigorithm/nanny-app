# The admin console: a private S3 bucket served through CloudFront.

resource "aws_s3_bucket" "admin" {
  bucket = "${local.name}-admin-${data.aws_caller_identity.current.account_id}"
}

resource "aws_s3_bucket_public_access_block" "admin" {
  bucket                  = aws_s3_bucket.admin.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_policy" "admin" {
  bucket = aws_s3_bucket.admin.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "s3:GetObject"
      Resource  = "${aws_s3_bucket.admin.arn}/*"
      Principal = { Service = "cloudfront.amazonaws.com" }
      Condition = { StringEquals = { "AWS:SourceArn" = aws_cloudfront_distribution.admin.arn } }
    }]
  })
}

resource "aws_cloudfront_origin_access_control" "admin" {
  name                              = "${local.name}-admin"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

# Client-side routes such as /bookings/12 have no file behind them: serve the
# app, as the rewrite in apps/admin/vercel.json does.
resource "aws_cloudfront_function" "admin_spa" {
  name    = "${local.name}-admin-spa"
  runtime = "cloudfront-js-2.0"
  code    = file("${path.module}/spa-rewrite.js")
}

# AWS-managed policies, by their fixed global ids.
locals {
  cache_policy_optimized  = "658327ea-f89d-4fab-a63d-7e88639e58f6" # CachingOptimized
  headers_policy_security = "67f7725c-6f97-4210-82d7-5512b31e9d03" # SecurityHeadersPolicy
}

resource "aws_cloudfront_distribution" "admin" {
  enabled             = true
  comment             = "${local.name} admin console"
  default_root_object = "index.html"
  http_version        = "http2and3"
  is_ipv6_enabled     = true
  price_class         = "PriceClass_200" # includes the Middle East

  origin {
    origin_id                = "s3"
    domain_name              = aws_s3_bucket.admin.bucket_regional_domain_name
    origin_access_control_id = aws_cloudfront_origin_access_control.admin.id
  }

  default_cache_behavior {
    target_origin_id           = "s3"
    allowed_methods            = ["GET", "HEAD"]
    cached_methods             = ["GET", "HEAD"]
    viewer_protocol_policy     = "redirect-to-https"
    compress                   = true
    cache_policy_id            = local.cache_policy_optimized
    response_headers_policy_id = local.headers_policy_security

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.admin_spa.arn
    }
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    cloudfront_default_certificate = true
  }
}
