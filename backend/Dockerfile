
FROM node:24-alpine AS deps
WORKDIR /app

ENV DATABASE_URL=postgresql://foundit:build@localhost:5432/foundit?schema=public

COPY package.json package-lock.json ./
COPY prisma.config.ts ./
COPY prisma ./prisma

RUN npm ci

COPY tsconfig.json ./
COPY src ./src

RUN npm run build


FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

COPY --from=deps /app/package.json /app/package-lock.json ./
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/dist ./dist
COPY --from=deps /app/prisma ./prisma
COPY --from=deps /app/src/generated ./src/generated
COPY --from=deps /app/prisma.config.ts ./

EXPOSE 3000

CMD ["npm", "start"]
