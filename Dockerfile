FROM node:24-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json next.config.ts ./
COPY src ./src
RUN --network=none LLM_RADAR_STANDALONE=1 npm run build

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3210 LLM_RADAR_DATA=/app/data
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY LICENSE ./
COPY docker/copie.mjs ./
COPY src/app/polices/LICENCE-*.txt ./licences/
# Docker reprend le propriétaire du dossier pour un volume nommé neuf.
RUN mkdir -p data && chown node:node data && chmod 700 data
USER node
EXPOSE 3210
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3210/sante', {redirect:'error'}).then(r=>process.exit(r.status===204?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "server.js"]
