# Система резервного копирования базы данных

## Описание

Система автоматически создает резервные копии базы данных PostgreSQL и загружает их в отдельное облачное хранилище S3 с использованием выделенного сервисного пользователя. Резервные копии создаются ежедневно в 2:00 ночи и хранятся в течение указанного периода времени (по умолчанию 7 дней).

## Структура проекта

Компоненты резервного копирования находятся в директории `src/api/backup/`:

- `backup.service.ts` - сервис для создания и управления резервными копиями
- `backup.controller.ts` - контроллер с эндпоинтами для ручного запуска резервного копирования
- `backup.module.ts` - модуль, объединяющий сервис и контроллер

## Предварительные требования

### Вариант 1: Использование Docker (рекомендуется)

Если PostgreSQL запущен в Docker-контейнере, система может использовать этот контейнер для создания резервных копий. Для этого требуется:

1. Доступ к Docker API с хост-машины
2. Доступ к контейнеру PostgreSQL

### Вариант 2: Локальная установка PostgreSQL клиента

Если вы не используете Docker или предпочитаете использовать локальную установку pg_dump:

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
BACKUP_DIR=/path/to/backup/directory  # Директория для временного хранения резервных копий
BACKUP_RETENTION_DAYS=7               # Количество дней хранения резервных копий
BACKUP_API_KEY=your-secret-api-key    # Секретный ключ для доступа к вебхуку резервного копирования

# Настройки Docker для резервного копирования
USE_DOCKER_FOR_BACKUP=false           # Использовать Docker для резервного копирования (по умолчанию false)
POSTGRES_CONTAINER_NAME=postgres_container  # Имя контейнера PostgreSQL (если USE_DOCKER_FOR_BACKUP=true)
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
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_USER=postgres
DATABASE_PASSWORD=your-password
DATABASE_DB=your-database
```

## Как это работает

### При использовании Docker (USE_DOCKER_FOR_BACKUP=true)

1. Система выполняет команду `pg_dump` внутри контейнера PostgreSQL
2. Копирует созданный дамп из контейнера на хост-машину
3. Сжимает дамп с помощью gzip
4. Загружает сжатый дамп в S3
5. Удаляет временные файлы

### При использовании локальной установки (USE_DOCKER_FOR_BACKUP=false)

1. Система использует локально установленный `pg_dump` для создания дампа
2. Сжимает дамп с помощью gzip
3. Загружает сжатый дамп в S3
4. Удаляет временные файлы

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

   **С использованием Docker:**

   ```bash
   docker cp backup_file.dump postgres_container:/tmp/
   docker exec postgres_container pg_restore -U postgres_user -d postgres_db -c /tmp/backup_file.dump
   docker exec postgres_container rm /tmp/backup_file.dump
   ```

   **С использованием локальной установки:**

   ```bash
   pg_restore -h hostname -U username -d database_name -c backup_file.dump
   ```

## Мониторинг

Все действия системы резервного копирования логируются с использованием встроенного логгера NestJS. Проверяйте логи приложения для отслеживания успешных и неудачных операций резервного копирования.
