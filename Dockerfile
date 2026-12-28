# Serveur ROADER : construit le jeu, puis le sert avec les parties en ligne, sur un seul port (2567).
FROM node:26-bookworm-slim AS base
RUN npm install -g pnpm@12.31.0
WORKDIR /jeu

FROM base AS construction
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ./
COPY apps/client/package.json apps/client/
COPY apps/server/package.json apps/server/
COPY packages/content/package.json packages/content/
COPY packages/physics/package.json packages/physics/
COPY packages/protocol/package.json packages/protocol/
COPY packages/world/package.json packages/world/
RUN pnpm install --frozen-lockfile
COPY packages packages
COPY apps apps
ENV VITE_MONDE=continent
RUN pnpm --filter @roader/client build

FROM base AS dependances
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/client/package.json apps/client/
COPY apps/server/package.json apps/server/
COPY packages/content/package.json packages/content/
COPY packages/physics/package.json packages/physics/
COPY packages/protocol/package.json packages/protocol/
COPY packages/world/package.json packages/world/
RUN pnpm install --frozen-lockfile --prod --filter "@roader/server..."

FROM node:26-bookworm-slim
WORKDIR /jeu
ENV NODE_ENV=production MONDE=continent PORT=2567 HOTE=0.0.0.0 DOSSIER_DONNEES=/donnees
COPY --from=dependances /jeu ./
COPY tsconfig.json ./
COPY db db
COPY packages packages
COPY apps/server/src apps/server/src
COPY --from=construction /jeu/apps/client/dist apps/client/dist
RUN mkdir -p /donnees && chown node:node /donnees
USER node
VOLUME /donnees
EXPOSE 2567
WORKDIR /jeu/apps/server
# node est lancé directement : il reçoit l'arrêt et enregistre la partie avant de s'éteindre
CMD ["node", "--import", "tsx", "src/main.ts"]
