FROM node:22-alpine
WORKDIR /app
COPY package.json server.js engine.js accounts.js roles.js ./
COPY docs ./docs
COPY public ./public
ENV PORT=3000 DATA_FILE=/data/data.json
VOLUME /data
EXPOSE 3000
HEALTHCHECK CMD wget -qO- http://localhost:3000/healthz || exit 1
CMD ["node", "server.js"]
