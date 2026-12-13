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
RUN npm i -g pnpm@${PNPM_VERSION}
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/dist/apps/api ./
COPY --from=build /app/dist/apps/web/browser ./web
RUN pnpm install --prod
EXPOSE 3000
CMD ["node", "main.js"]
