FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

COPY src ./src
COPY adapters ./adapters
COPY data ./data
COPY web ./web
COPY scripts/build.mjs ./scripts/build.mjs

RUN node scripts/build.mjs && chown -R node:node /app

USER node
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=8080

EXPOSE 8080

CMD ["node", "adapters/cloudrun/server.mjs"]
