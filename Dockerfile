FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY client ./client
COPY server ./server
RUN set -o pipefail; \
    find client server package.json package-lock.json -type f -exec sha256sum {} + \
      | sort | sha256sum | cut -d ' ' -f 1 > .build-release \
    && npm test \
    && VITE_APP_RELEASE="$(cat .build-release)" npm run build
ENV NODE_ENV=production
EXPOSE 8080
CMD ["npm", "start"]
