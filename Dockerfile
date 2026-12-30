FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci
COPY . .
RUN npm run build && mkdir -p uploads && chown node:node uploads
USER node
ENV HOST=0.0.0.0
CMD ["sh","-c","npm run db -- --skip-generate && npm start"]
