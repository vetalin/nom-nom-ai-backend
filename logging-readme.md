# Система логирования в Nom-Nom-AI

В проекте реализована централизованная система логирования на базе встроенного логгера NestJS, интегрированного с Loki и Grafana. Это позволяет сохранить привычный интерфейс логирования NestJS и при этом отправлять логи в централизованное хранилище.

## Компоненты системы

- **NestJS Logger** - встроенный логгер фреймворка NestJS для логирования в консоль
- **Loki** - сервис для хранения и индексации логов
- **Grafana** - сервис для визуализации и анализа логов
- **Winston** - библиотека для логирования с транспортом для Loki

## Запуск системы

Система логирования запускается автоматически вместе с основным приложением через Docker Compose:

```bash
docker-compose up -d
```

После запуска сервисы доступны по адресам:

- Grafana: http://localhost:3010 (логин: admin, пароль: admin)
- Loki: http://localhost:3100

## Архитектура логирования

В проекте используется несколько уровней логирования:

1. **LoggerService** - кастомный сервис, реализующий интерфейс `LoggerService` из NestJS, который отправляет логи как в консоль (через стандартный Logger NestJS), так и в Loki (через Winston).

2. **Глобальное логирование** - LoggerService установлен на уровне приложения с помощью `app.useLogger(logger)` в main.ts, что позволяет использовать его для всех системных сообщений NestJS.

3. **Middleware для HTTP-запросов** - автоматически логирует все входящие HTTP-запросы и ответы на них.

4. **Фильтр исключений** - перехватывает и логирует все необработанные исключения.

## Использование LoggerService

### В контроллерах и сервисах

```typescript
import { Controller, Injectable } from '@nestjs/common';
import { LoggerService } from '../../services/logger.service';

@Injectable()
export class YourService {
  constructor(private logger: LoggerService) {}

  someMethod() {
    this.logger.log('Информационное сообщение', 'YourService');

    try {
      // какой-то код
    } catch (error) {
      this.logger.error('Произошла ошибка', error.stack, 'YourService');
      throw error;
    }
  }
}
```

### Доступные методы логирования

- `log(message, context?)` - информационное сообщение (уровень INFO)
- `error(message, trace?, context?)` - ошибка (уровень ERROR)
- `warn(message, context?)` - предупреждение (уровень WARN)
- `debug(message, context?)` - отладочное сообщение (уровень DEBUG)
- `verbose(message, context?)` - подробное сообщение (уровень VERBOSE)

## Преимущества используемого подхода

1. **Совместимость с NestJS** - используется стандартный интерфейс логирования NestJS.
2. **Двойное логирование** - логи отправляются как в консоль (для локальной разработки), так и в Loki (для централизованного хранения).
3. **Автоматическое логирование HTTP** - все запросы и ответы логируются автоматически.
4. **Обработка исключений** - все необработанные исключения перехватываются и логируются.

## Настройка Grafana

После первого запуска необходимо настроить Grafana для работы с Loki:

1. Войдите в Grafana (http://localhost:3010) с учетными данными (admin/admin)
2. Перейдите в раздел Configuration -> Data sources
3. Нажмите "Add data source" и выберите Loki
4. В поле URL укажите http://loki:3100
5. Нажмите "Save & Test"

### Создание дашборда для логов

1. Перейдите в раздел Dashboards -> Create new dashboard
2. Добавьте новую панель (Add panel)
3. Выберите Loki как источник данных
4. В поле запроса введите: `{app="nom-nom-ai-backend"}`
5. Для фильтрации по уровню логирования: `{app="nom-nom-ai-backend", level="error"}`
6. Для фильтрации HTTP-запросов: `{app="nom-nom-ai-backend", context="HttpRequest"}`

## Настройка переменных окружения

В файле `.env` можно настроить следующие параметры:

```
# Grafana & Loki настройки
GRAFANA_ADMIN_USER=admin       # Имя пользователя для Grafana
GRAFANA_ADMIN_PASSWORD=admin   # Пароль для Grafana
LOKI_HOST=http://loki:3100     # URL сервиса Loki
APP_NAME=nom-nom-ai-backend    # Имя приложения для меток в логах
```
