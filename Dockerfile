FROM node:20.17.0 AS build

# Устанавливаем рабочую директорию
WORKDIR /app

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

# Копируем только необходимые файлы из предыдущего этапа
COPY --from=build /app/dist ./dist
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package*.json ./
COPY --from=build /app/.env ./
COPY --from=build /app/migrations ./migrations
COPY --from=build /app/database ./database


CMD [ "npm", "run", "schema:sync" ]
# In your package.json file, the start script should like this: "start": "node -r ts-node/register yourAppEntryPoint.ts"
CMD [ "npm", "run", "start:prod" ]