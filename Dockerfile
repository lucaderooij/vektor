# syntax=docker/dockerfile:1

FROM node:24.22.3-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
# "test" builds the test version (compose.preview.yaml): another name and icons.
ARG VEKTOR_VARIANT=
ENV VEKTOR_VARIANT=$VEKTOR_VARIANT
# Ends itself when it hangs, sooner than CI's limit on `docker build`: a cancelled build can keep
# running in a daemon that is short of memory. `|| exit 1` keeps a shell as process 1, which ends
# everything the step started; as process 1 itself, the command would ignore the KILL.
RUN timeout -s KILL 15m npm run build || exit 1

FROM node:24.22.3-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

FROM node:24.22.3-alpine
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000
WORKDIR /app
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node drizzle ./drizzle
COPY --chown=node:node package.json ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "dist/node/server/index.js"]
