# One container: API + tower + the built lander (served by the API). State is SQLite on the /data volume.
FROM node:26-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:26-slim
ENV NODE_ENV=production PORT=8873 DB_FILE=/data/app.db TOWER=on STATIC_DIR=dist
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --include=dev
COPY --from=build /app/dist ./dist
COPY server ./server
COPY shared ./shared
COPY docs ./docs
RUN mkdir -p /data && chown -R node:node /data /app
USER node
VOLUME /data
EXPOSE 8873
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# Required at run time: SESSION_SECRET, SECRETS_KEY, PUBLIC_URL, SLACK_CLIENT_ID/SECRET/REDIRECT_URI, SLACK_TEAM_ID, ADMIN_EMAILS (see docs/DEPLOY.md)
CMD ["npx", "tsx", "server/index.ts"]
