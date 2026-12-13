ARG PNPM_VERSION=12.26.0

FROM node:24-alpine AS build
ARG PNPM_VERSION
RUN npm i -g pnpm@${PNPM_VERSION}
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml* ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build pnpm prisma generate
RUN pnpm nx run-many -t build -p api web --configuration=production
RUN node tools/add-prisma-client-dependency.cjs

FROM node:24-alpine
ARG PNPM_VERSION
RUN apk add --no-cache openssl
RUN npm i -g pnpm@${PNPM_VERSION}
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/dist/apps/api ./
COPY --from=build /app/dist/apps/web/browser ./web
COPY --from=build /app/pnpm-workspace.yaml /app/prisma7.config.ts ./
COPY --from=build /app/prisma ./prisma
RUN pnpm install --prod
EXPOSE 3000
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node main.js"]
