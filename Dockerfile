FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY frontend ./frontend
COPY backend ./backend
ARG APP_RELEASE
RUN VITE_APP_RELEASE="$APP_RELEASE" npm run build
ENV NODE_ENV=production
EXPOSE 8080
CMD ["npm", "start"]
