FROM node:18-alpine

WORKDIR /app

# Copiar dependencias e instalar
COPY package*.json ./
RUN npm ci --only=production

# Copiar código fuente
COPY . .

# Exponer puerto
EXPOSE 13000

# Variables de entorno
ENV NODE_ENV=production
ENV PORT=13000
ENV HOST=0.0.0.0

# Ejecutar como root para acceder al socket Docker
CMD ["node", "server.js"]