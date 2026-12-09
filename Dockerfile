FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --legacy-peer-deps || npm install --force

COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

RUN npm run build || (echo "=== ERROR NEXT BUILD ===" && npm run build 2>&1 | tail -n 35 && exit 1)

EXPOSE 3000
CMD ["npx", "next", "start", "-p", "3000"]
