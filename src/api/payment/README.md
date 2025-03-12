# Модуль платежей

Модуль для работы с платежами через YooMoney API. Позволяет создавать платежи, получать информацию о них и обрабатывать уведомления от платежной системы.

## Эндпоинты

### Создание платежа

```
POST /payment
```

#### Требования

- Авторизация (JWT токен)

#### Тело запроса

```json
{
  "type": "premium_monthly",
  "description": "Оплата ежемесячной подписки на премиум-тариф",
  "returnUrl": "https://nom-nom-ai.ru/payment/success",
  "savePaymentMethod": true,
  "autoConfirmInDev": true
}
```

> Примечание: параметр `autoConfirmInDev` используется только в режиме разработки для автоматического подтверждения платежа без необходимости получения webhook от YooMoney.

#### Ответ

```json
{
  "id": "uuid",
  "userId": "uuid",
  "paymentId": "string",
  "status": "pending",
  "type": "premium_monthly",
  "amount": 299,
  "paymentUrl": "https://yoomoney.ru/checkout/...",
  "description": "Оплата ежемесячной подписки на премиум-тариф",
  "createdAt": "2023-07-10T12:00:00Z",
  "paidAt": null,
  "metadata": {
    "userId": "uuid",
    "paymentType": "premium_monthly"
  }
}
```

### Получение списка платежей пользователя

```
GET /payment/user
```

#### Требования

- Авторизация (JWT токен)

#### Ответ

```json
[
  {
    "id": "uuid",
    "userId": "uuid",
    "paymentId": "string",
    "status": "succeeded",
    "type": "premium_monthly",
    "amount": 299,
    "paymentUrl": "https://yoomoney.ru/checkout/...",
    "description": "Оплата ежемесячной подписки на премиум-тариф",
    "createdAt": "2023-07-10T12:00:00Z",
    "paidAt": "2023-07-10T12:05:00Z",
    "metadata": {
      "userId": "uuid",
      "paymentType": "premium_monthly"
    }
  }
]
```

### Получение информации о платеже

```
GET /payment/:id
```

#### Требования

- Авторизация (JWT токен)

#### Параметры

- `id` - ID платежа в системе

#### Ответ

```json
{
  "id": "uuid",
  "userId": "uuid",
  "paymentId": "string",
  "status": "succeeded",
  "type": "premium_monthly",
  "amount": 299,
  "paymentUrl": "https://yoomoney.ru/checkout/...",
  "description": "Оплата ежемесячной подписки на премиум-тариф",
  "createdAt": "2023-07-10T12:00:00Z",
  "paidAt": "2023-07-10T12:05:00Z",
  "metadata": {
    "userId": "uuid",
    "paymentType": "premium_monthly"
  }
}
```

### Обработка уведомлений от YooMoney

```
POST /payment/webhook
```

#### Тело запроса

Тело запроса соответствует формату уведомлений от YooMoney.

#### Ответ

```json
{
  "success": true
}
```

### Имитация webhook для тестирования (только для dev-режима)

```
POST /payment/dev-webhook/:paymentId
```

#### Требования

- Авторизация (JWT токен)
- Режим разработки (NODE_ENV=development)

#### Параметры

- `paymentId` - ID платежа в системе YooMoney

#### Ответ

```json
{
  "success": true
}
```

## Настройка

Для работы с модулем необходимо указать следующие переменные окружения:

```
YOOMONEY_SHOP_ID=your_shop_id
YOOMONEY_SECRET_KEY=your_secret_key
PAYMENT_RETURN_URL=https://nom-nom-ai.ru/payment/success
PREMIUM_MONTHLY_PRICE=299
NODE_ENV=development # для локальной разработки
```

## Тестирование платежей в режиме разработки

В режиме разработки (NODE_ENV=development) доступны два способа тестирования платежей без необходимости получения реальных webhook от YooMoney:

1. **Автоматическое подтверждение при создании платежа**:
   При создании платежа укажите параметр `autoConfirmInDev: true`. Платеж будет автоматически подтвержден через 2 секунды после создания.

   ```json
   {
     "type": "premium_monthly",
     "autoConfirmInDev": true
   }
   ```

2. **Ручная имитация webhook**:
   Вызовите эндпоинт `/payment/dev-webhook/:paymentId` для имитации webhook от YooMoney.

   ```
   POST /payment/dev-webhook/22e12f66-000f-5000-8000-18db351245c7
   ```

> **Важно**: Эти методы работают только в режиме разработки (NODE_ENV=development) и предназначены исключительно для тестирования.

## Документация YooMoney API

Подробная документация по YooMoney API доступна по адресу:
https://github.com/a2seven/yoocheckout/blob/dev/README.ru.md

## API управления подпиской

### Получение информации о подписке

```
GET /subscription
```

#### Требования

- Авторизация (JWT токен)

#### Ответ

```json
{
  "isActive": true,
  "type": "premium_monthly",
  "expiresAt": "2023-08-10T12:00:00Z",
  "nextPaymentDate": "2023-08-07T12:00:00Z",
  "nextPaymentAmount": 59,
  "hasPaymentMethod": true,
  "paymentMethodInfo": "MasterCard *4444"
}
```

### Включение автопродления подписки

```
POST /subscription/enable-auto-renewal
```

#### Требования

- Авторизация (JWT токен)
- Наличие сохраненного метода оплаты

#### Ответ

```json
{
  "success": true
}
```

### Отключение автопродления подписки

```
POST /subscription/disable-auto-renewal
```

#### Требования

- Авторизация (JWT токен)

#### Ответ

```json
{
  "success": true
}
```

### Отмена подписки

```
POST /subscription/cancel
```

#### Требования

- Авторизация (JWT токен)

#### Описание

Отключает автоматическое продление подписки. Премиум-статус сохраняется до окончания оплаченного периода.

#### Ответ

```json
{
  "success": true
}
```
