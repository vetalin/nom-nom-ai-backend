# Система резервного копирования базы данных

## Обзор

Система резервного копирования базы данных предоставляет функциональность для создания и восстановления резервных копий базы данных PostgreSQL. Система работает через сеть Docker, подключаясь напрямую к контейнеру PostgreSQL.

## Предварительные требования

1. PostgreSQL должен быть доступен по сети Docker или по IP-адресу
2. В контейнере бэкенда должны быть установлены:
   - `pg_dump` и `pg_restore` (версия должна соответствовать версии PostgreSQL)
   - `gzip` для сжатия резервных копий
   - `curl` для загрузки резервных копий при восстановлении
   - `netcat` для проверки доступности PostgreSQL (опционально)

## Настройка

Для настройки системы резервного копирования необходимо установить следующие переменные окружения:

```
# Настройки базы данных
DATABASE_HOST=postgres_container  # Имя контейнера PostgreSQL или IP-адрес
DATABASE_PORT=5432                # Порт PostgreSQL
DATABASE_USER=nom-nom-admin       # Пользователь PostgreSQL
DATABASE_PASSWORD=password        # Пароль пользователя PostgreSQL
DATABASE_NAME=nomnom              # Имя базы данных

# Настройки резервного копирования
BACKUP_DIR=/tmp/backups           # Директория для хранения резервных копий
BACKUP_RETENTION_DAYS=7           # Количество дней хранения резервных копий
BACKUP_DB_HOST=postgres_container # Приоритетный хост для подключения к PostgreSQL (опционально)
BACKUP_DB_PORT=5432               # Приоритетный порт для подключения к PostgreSQL (опционально)
API_KEY=your-api-key-here         # API ключ для доступа к эндпоинтам резервного копирования
```

Приоритет для определения хоста PostgreSQL:

1. `BACKUP_DB_HOST` (если указан)
2. `DATABASE_HOST` (если указан)
3. `postgres_container` (значение по умолчанию)

Приоритет для определения порта PostgreSQL:

1. `BACKUP_DB_PORT` (если указан)
2. `DATABASE_PORT` (если указан)
3. `5432` (значение по умолчанию)

## Совместимость версий PostgreSQL

Важно: версия клиента `pg_dump` и `pg_restore` должна соответствовать версии сервера PostgreSQL. Если версии не совпадают, операции резервного копирования и восстановления могут завершиться с ошибкой.

В Dockerfile необходимо установить версию клиента PostgreSQL, соответствующую версии сервера:

```dockerfile
# Для PostgreSQL 15
RUN apt-get update && apt-get install -y postgresql-client-15 gzip netcat-openbsd curl

# Для PostgreSQL 16
RUN apt-get update && apt-get install -y postgresql-client-16 gzip netcat-openbsd curl

# Для PostgreSQL 17
RUN apt-get update && apt-get install -y curl gnupg2 lsb-release && \
    curl -fsSL https://www.postgresql.org/media/keys/ACCC4CF8.asc | gpg --dearmor -o /usr/share/keyrings/postgresql-keyring.gpg && \
    echo "deb [signed-by=/usr/share/keyrings/postgresql-keyring.gpg] http://apt.postgresql.org/pub/repos/apt/ $(lsb_release -cs)-pgdg main" > /etc/apt/sources.list.d/pgdg.list && \
    apt-get update && \
    apt-get install -y postgresql-client-17 gzip netcat-openbsd curl
```

## API Эндпоинты

### Создание резервной копии

```
POST /backup
```

Заголовки:

```
x-api-key: your-api-key-here
```

Ответ:

```json
{
  "filePath": "/tmp/backups/backup_nomnom_2023-03-16T05-41-59-353Z.dump.gz"
}
```

### Получение списка доступных резервных копий

```
GET /backup
```

Заголовки:

```
x-api-key: your-api-key-here
```

Ответ:

```json
[
  {
    "key": "nomnom/backup_nomnom_2023-03-16T05-41-59-353Z.dump.gz",
    "lastModified": "2023-03-16T05:41:59.353Z",
    "size": 1024000
  },
  {
    "key": "nomnom/backup_nomnom_2023-03-15T05-41-59-353Z.dump.gz",
    "lastModified": "2023-03-15T05:41:59.353Z",
    "size": 1020000
  }
]
```

### Восстановление из резервной копии

```
POST /backup/restore
```

Заголовки:

```
x-api-key: your-api-key-here
Content-Type: application/json
```

Тело запроса:

```json
{
  "backupKey": "nomnom/backup_nomnom_2023-03-16T05-41-59-353Z.dump.gz"
}
```

Ответ:

```json
{
  "message": "Восстановление базы данных успешно завершено"
}
```

Параметр `backupKey` - это ключ файла резервной копии в S3 хранилище. Обычно он имеет формат `имя_базы/имя_файла_резервной_копии.dump.gz`.

## Автоматическое резервное копирование

Система настроена на автоматическое создание резервных копий каждый день в полночь с помощью планировщика задач NestJS.

## Хранение резервных копий

Резервные копии хранятся в S3 хранилище и локально в директории, указанной в переменной окружения `BACKUP_DIR`. Старые резервные копии автоматически удаляются после истечения срока хранения, указанного в переменной окружения `BACKUP_RETENTION_DAYS`.

## Процесс восстановления

При восстановлении базы данных из резервной копии происходит следующее:

1. Загрузка файла резервной копии из S3 по указанному ключу
2. Распаковка файла (если он сжат)
3. Полная очистка базы данных (удаление схемы public и создание её заново)
4. Восстановление базы данных с помощью `pg_restore`
5. Удаление временных файлов

Важно: процесс восстановления полностью удаляет все данные в базе данных перед восстановлением из резервной копии. Это гарантирует отсутствие конфликтов и целостность данных после восстановления.

## Отладка

Для отладки проблем с подключением к PostgreSQL можно использовать команду:

```bash
nc -zv postgres_container 5432
```

Эта команда проверяет доступность PostgreSQL по указанному хосту и порту.
