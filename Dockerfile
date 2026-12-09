FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --legacy-peer-deps || npm install --force

COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

RUN /bin/sh -c 'npm run build 2>&1 | tee /tmp/build.log; EXIT_CODE=${PIPESTATUS[0]:-1}; if [ "$EXIT_CODE" -ne 0 ]; then echo "=== DETAIL ERROR NEXT BUILD ==="; tail -n 35 /tmp/build.log; exit "$EXIT_CODE"; fi'

EXPOSE 3000
CMD ["npx", "next", "start", "-p", "3000"]
