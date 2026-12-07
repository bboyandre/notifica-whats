# Contexto de build: raiz do monorepo.
FROM node:24-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/

FROM base AS build
RUN npm ci -w api
COPY apps/api apps/api
RUN npm run build -w api

FROM base
ENV NODE_ENV=production
ENV WHATSAPP_SESSION_DIR=/app/data/whatsapp
# O volume herda o dono desta pasta.
RUN mkdir -p /app/data/whatsapp && chown -R node:node /app/data && chmod 700 /app/data/whatsapp
RUN npm ci -w api --omit=dev && npm cache clean --force
COPY apps/api/prisma apps/api/prisma
COPY apps/api/prisma.config.ts apps/api/
COPY --from=build /app/apps/api/dist apps/api/dist
WORKDIR /app/apps/api
USER node
EXPOSE 3001
CMD ["sh", "-c", "npx prisma migrate deploy && exec node dist/main.js"]
