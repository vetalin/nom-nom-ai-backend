# Система резервного копирования базы данных

## Описание

Система автоматически создает резервные копии базы данных PostgreSQL и загружает их в отдельное облачное хранилище S3 с использованием выделенного сервисного пользователя. Резервные копии создаются ежедневно в 2:00 ночи и хранятся в течение указанного периода времени (по умолчанию 7 дней).

## Структура проекта

Компоненты резервного копирования находятся в директории `src/api/backup/`:

- `backup.service.ts` - сервис для создания и управления резервными копиями
- `backup.controller.ts` - контроллер с эндпоинтами для ручного запуска резервного копирования
- `backup.module.ts` - модуль, объединяющий сервис и контроллер

## Предварительные требования

### Совместимость версий PostgreSQL

**Важно**: Версия PostgreSQL клиента (`pg_dump`) должна соответствовать версии сервера PostgreSQL. В текущей конфигурации используется PostgreSQL 17. Если версия вашего сервера PostgreSQL отличается, вам необходимо установить соответствующую версию клиента в Dockerfile:

```dockerfile
# Для PostgreSQL 17
RUN apt-get install -y postgresql-client-17

# Для PostgreSQL 16
RUN apt-get install -y postgresql-client-16

# Для PostgreSQL 15
RUN apt-get install -y postgresql-client-15
```

### Работа в Docker-окружении

Если ваше приложение работает в Docker-контейнере, вам необходимо:

1. Установить PostgreSQL клиент внутри контейнера с бэкендом:

   ```dockerfile
   # Добавьте в Dockerfile вашего бэкенда
   RUN apt-get update && apt-get install -y postgresql-client gzip
   ```

2. Убедиться, что контейнеры находятся в одной Docker-сети и могут обращаться друг к другу по имени контейнера.

### Работа вне Docker

Если вы запускаете приложение вне Docker, установите PostgreSQL клиент:

#### Ubuntu/Debian

```bash
sudo apt-get update
sudo apt-get install -y postgresql-client
```

#### CentOS/RHEL

```bash
sudo yum install -y postgresql
```

#### macOS

```bash
brew install postgresql
```

## Настройка

1. Добавьте следующие переменные окружения в файл `.env`:

```
# Настройки для резервного копирования базы данных
BACKUP_DIR=/tmp/backups                # Директория для временного хранения резервных копий
BACKUP_RETENTION_DAYS=7                # Количество дней хранения резервных копий
BACKUP_API_KEY=your-secret-api-key     # Секретный ключ для доступа к вебхуку резервного копирования

# Настройки Docker для резервного копирования
USE_DOCKER_NETWORK=true                # Использовать Docker-сеть для подключения к PostgreSQL
POSTGRES_CONTAINER_NAME=postgres_container  # Имя контейнера PostgreSQL (используется как хост при USE_DOCKER_NETWORK=true)
```

2. Настройте переменные окружения для доступа к отдельному S3 bucket для резервных копий:

```
# Настройки S3 для резервного копирования (отдельный bucket и пользователь)
BACKUP_AWS_REGION=your-backup-region
BACKUP_AWS_ENDPOINT=your-backup-endpoint
BACKUP_AWS_ACCESS_KEY_ID=your-backup-access-key
BACKUP_AWS_SECRET_ACCESS_KEY=your-backup-secret-key
BACKUP_AWS_BUCKET_NAME=your-backup-bucket-name
```

3. Убедитесь, что у вас настроены переменные окружения для доступа к базе данных:

```
DATABASE_PORT=5432
DATABASE_USER=postgres
DATABASE_PASSWORD=your-password
DATABASE_DB=your-database
```

## Как это работает

### При работе в Docker-сети (USE_DOCKER_NETWORK=true)

1. Система подключается к PostgreSQL по имени контейнера через Docker-сеть
2. Создает дамп базы данных с помощью pg_dump
3. Сжимает дамп с помощью gzip
4. Загружает сжатый дамп в S3
5. Удаляет временные файлы

### При работе вне Docker-сети (USE_DOCKER_NETWORK=false)

1. Система подключается к PostgreSQL по указанному хосту (DATABASE_HOST)
2. Создает дамп базы данных с помощью pg_dump
3. Сжимает дамп с помощью gzip
4. Загружает сжатый дамп в S3
5. Удаляет временные файлы

## Использование

### Автоматическое резервное копирование

Резервные копии создаются автоматически каждый день в 2:00 ночи. Вы можете изменить расписание, отредактировав декоратор `@Cron` в файле `src/api/backup/backup.service.ts`.

### Ручное резервное копирование

Вы можете запустить резервное копирование вручную, используя один из следующих способов:

#### Через POST запрос

```bash
curl -X POST http://your-api-url/admin/backups/trigger -H "Authorization: Bearer your-jwt-token"
```

#### Через GET запрос (удобно для вызова из браузера или планировщика)

```bash
curl -X GET http://your-api-url/admin/backups/trigger -H "Authorization: Bearer your-jwt-token"
```

Или просто откройте URL в браузере с установленным заголовком авторизации:

```
http://your-api-url/admin/backups/trigger
```

#### Через вебхук (для внешних систем или cron)

Вы можете настроить внешние системы или cron для запуска резервного копирования через вебхук:

```bash
curl -X GET "http://your-api-url/admin/backups/webhook?key=your-secret-api-key"
```

Для этого необходимо настроить секретный ключ API в переменной окружения `BACKUP_API_KEY`.

> **Примечание**: Для доступа к эндпоинтам `/admin/backups/trigger` требуются права PREMIUM пользователя. Эндпоинт `/admin/backups/webhook` доступен без аутентификации, но требует правильного API ключа.

## Структура хранения

Резервные копии хранятся в отдельном S3 bucket с ключом `database-name/backup_database-name_timestamp.dump.gz`, где:

- `database-name` - имя базы данных
- `timestamp` - временная метка в формате ISO 8601 (например, `2023-05-15T12-30-45-000Z`)

## Безопасность

Для повышения безопасности система использует:

- Отдельный S3 bucket для хранения резервных копий
- Отдельного сервисного пользователя с ограниченными правами
- Приватный доступ к файлам (ACL: private)
- Временное хранение файлов на локальном диске с последующим удалением

## Восстановление из резервной копии

Для восстановления базы данных из резервной копии:

1. Скачайте резервную копию из S3 (потребуются учетные данные для доступа к bucket с резервными копиями)
2. Распакуйте файл: `gunzip backup_file.dump.gz`
3. Восстановите базу данных:

   **При работе в Docker-сети:**

   ```bash
   # Восстановление напрямую через сеть Docker
   PGPASSWORD="your-password" pg_restore -h postgres_container -p 5432 -U postgres_user -d postgres_db -c backup_file.dump
   ```

   **При работе вне Docker:**

   ```bash
   pg_restore -h hostname -U username -d database_name -c backup_file.dump
   ```

## Мониторинг

Все действия системы резервного копирования логируются с использованием встроенного логгера NestJS. Проверяйте логи приложения для отслеживания успешных и неудачных операций резервного копирования.
