FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY public ./public
COPY src ./src
RUN npm run build

FROM node:22-alpine
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY server/package.json server/package-lock.json ./server/
RUN npm ci --prefix server --omit=dev
COPY server/src ./server/src
ENV NODE_ENV=production
# Keeps the memory the picture drawing frees from piling up in several allocator pools (the instance has 512 MB).
ENV MALLOC_ARENA_MAX=2
EXPOSE 4000
# `exec` makes the server itself the process that gets the stop signal from a deploy, so it can finish a history import page and stop cleanly.
CMD ["sh", "-c", "node server/src/db/migrate.js && exec node server/src/index.js"]
