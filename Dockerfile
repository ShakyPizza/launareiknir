FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run typecheck && npm test && npm run build

FROM nginx:alpine
COPY nginx-headers.conf /etc/nginx/conf.d/headers.conf
COPY --from=builder /app/dist /usr/share/nginx/html
RUN nginx -t
HEALTHCHECK --interval=5s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -T 2 -O - http://127.0.0.1/ | grep -F 'id="current-calculator-root"' >/dev/null || exit 1
EXPOSE 80
