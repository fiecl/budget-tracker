# --- build stage ---
FROM node:20-alpine AS build
WORKDIR /app

# Make npm resilient to flaky networks
RUN npm config set fetch-retries 5 \
 && npm config set fetch-retry-mintimeout 20000 \
 && npm config set fetch-retry-maxtimeout 120000 \
 && npm config set fetch-timeout 600000

COPY package.json ./
RUN npm install --no-audit --no-fund --loglevel=error

COPY . .
RUN npx ng build --configuration production

# --- run stage ---
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/frontend/browser /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
