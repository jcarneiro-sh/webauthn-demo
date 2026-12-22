FROM node:24-alpine
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

RUN mkdir data && chown node data # the server writes its JSON file here
USER node
CMD ["node", "src/server.ts"]
