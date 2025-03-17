FROM node:20.17.0 AS build

# Устанавливаем рабочую директорию
WORKDIR /app

# Добавляем репозиторий PostgreSQL 17 и устанавливаем клиент
RUN apt-get update && apt-get install -y curl gnupg2 lsb-release && \
    curl -fsSL https://www.postgresql.org/media/keys/ACCC4CF8.asc | gpg --dearmor -o /usr/share/keyrings/postgresql-keyring.gpg && \
    echo "deb [signed-by=/usr/share/keyrings/postgresql-keyring.gpg] http://apt.postgresql.org/pub/repos/apt/ $(lsb_release -cs)-pgdg main" > /etc/apt/sources.list.d/pgdg.list && \
    apt-get update && \
    apt-get install -y postgresql-client-17 gzip

# Install app dependencies
# A wildcard (*) is used to ensure both package.json and package-lock.json are copied
COPY package*.json ./

RUN npm ci

# Bundle app source
COPY . .

RUN npm run build

# Используем легковесный образ для финальной сборки
FROM node:20.17.0-slim

WORKDIR /app

# Добавляем репозиторий PostgreSQL 17 и устанавливаем клиент в финальном образе
RUN apt-get update && apt-get install -y curl gnupg2 lsb-release && \
    curl -fsSL https://www.postgresql.org/media/keys/ACCC4CF8.asc | gpg --dearmor -o /usr/share/keyrings/postgresql-keyring.gpg && \
    echo "deb [signed-by=/usr/share/keyrings/postgresql-keyring.gpg] http://apt.postgresql.org/pub/repos/apt/ $(lsb_release -cs)-pgdg main" > /etc/apt/sources.list.d/pgdg.list && \
    apt-get update && \
    apt-get install -y postgresql-client-17 gzip netcat-openbsd curl

# Копируем только необходимые файлы из предыдущего этапа
COPY --from=build /app/dist ./dist
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package*.json ./
COPY --from=build /app/migrations ./migrations
COPY --from=build /app/database ./database
COPY --from=build /app/tsconfig.json ./
COPY --from=build /app/tsconfig.build.json ./

CMD npm run migration:run:prod && npm run start:prod