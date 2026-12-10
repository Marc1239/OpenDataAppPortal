FROM node:24-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json* ./
RUN npm ci

FROM node:24-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ENV PAYLOAD_SECRET=build-time-secret
ENV DATABASE_URI=mongodb://localhost:27017/build
RUN npm run build
# Nur Laufzeit-Abhängigkeiten ins Image übernehmen, keine Test- und Build-Werkzeuge.
RUN npm prune --omit=dev

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3001

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
# Systempakete (OpenSSL, zlib, busybox, musl) auf den aktuellen Patch-Stand
# bringen. Das Basis-Image wird nur mit neuen Node-Versionen neu gebaut und
# liefert sie dazwischen veraltet aus.
RUN apk upgrade --no-cache
# Zur Laufzeit wird kein Paketmanager gebraucht. Das npm aus dem Basis-Image
# bringt eigene, veraltete Abhängigkeiten mit, die der Container-Scan meldet.
# Das Seed-Skript läuft deshalb direkt über node_modules/.bin/tsx.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/src ./src
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules

RUN mkdir -p /app/media && chown -R nextjs:nodejs /app/media
VOLUME ["/app/media"]

USER nextjs
EXPOSE 3001

# Der Server lauscht auf dem Container-Hostnamen, nicht auf 127.0.0.1.
# Jede Antwort unter 500 zeigt, dass Server und Datenbankanbindung stehen.
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://'+require('os').hostname()+':3001/api/access').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
