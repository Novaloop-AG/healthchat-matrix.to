# ---- Build stage ----
FROM node:20-alpine AS build
WORKDIR /app
# corepack ships yarn (classic) honoring the committed yarn.lock
RUN corepack enable
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile
COPY . .
RUN yarn build            # outputs static site to /app/build

# ---- Runtime stage ----
FROM node:20-alpine
WORKDIR /app
COPY --from=build /app/build ./build
COPY serve.js ./serve.js
# Listens on 0.0.0.0:5000; zero runtime deps; only reads files (read-only-fs safe)
EXPOSE 5000
CMD ["node", "serve.js"]
