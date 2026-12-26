# syntax=docker/dockerfile:1
# Build from the repo root:
#   docker buildx build -f apps/backend/Dockerfile --platform linux/arm64 --target api .
#   docker buildx build -f apps/backend/Dockerfile --platform linux/amd64 --target migrate .

# Runs on the build machine's own CPU: everything it produces is plain
# JavaScript, so the arm64 image needs no emulation.
FROM --platform=$BUILDPLATFORM node:24-slim AS build
WORKDIR /repo
RUN corepack enable
ADD https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem /rds-ca.pem
RUN chmod 644 /rds-ca.pem
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ./
COPY packages packages
COPY apps/backend/package.json apps/backend/prisma.config.ts apps/backend/
COPY apps/backend/prisma apps/backend/prisma
RUN pnpm install --frozen-lockfile --filter "@nanny-app/backend..."
COPY apps/backend apps/backend
RUN cd apps/backend && node esbuild.config.mjs
# Production node_modules only. --ignore-scripts skips the `prisma generate`
# postinstall (the CLI is a dev dependency), so copy the generated client over.
RUN pnpm --filter @nanny-app/backend deploy --legacy --prod --ignore-scripts /out \
  && generated="$(dirname "$(realpath apps/backend/node_modules/@prisma/client)")/../.prisma" \
  && target="$(dirname "$(realpath /out/node_modules/@prisma/client)")/../.prisma" \
  && rm -rf "$target" && cp -r "$generated" "$target"

# One-off task that applies Prisma migrations. Separate from the API image
# because it needs the Prisma CLI and its native engine. Always amd64.
FROM node:24-slim AS migrate
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
COPY --from=build /repo/apps/backend/node_modules/prisma/package.json /tmp/prisma.json
RUN npm init -y >/dev/null \
  && npm install --no-fund --no-audit "prisma@$(node -p "require('/tmp/prisma.json').version")" dotenv@16
COPY apps/backend/prisma.config.ts ./
COPY apps/backend/prisma/schema.prisma prisma/
COPY apps/backend/prisma/migrations prisma/migrations
USER node
CMD ["node_modules/.bin/prisma", "migrate", "deploy"]

# No RUN steps here, so it cross-builds for arm64 anywhere.
FROM node:24-slim AS api
WORKDIR /app
ENV NODE_ENV=production PORT=3000
# RDS certificates are signed by Amazon's own CA, which Node does not trust by default.
COPY --from=build /rds-ca.pem ./
ENV NODE_EXTRA_CA_CERTS=/app/rds-ca.pem
COPY --from=build /out/package.json ./
COPY --from=build /out/node_modules node_modules
COPY --from=build /repo/apps/backend/dist dist
USER node
EXPOSE 3000
CMD ["node", "--enable-source-maps", "dist/server-bundle.cjs"]
