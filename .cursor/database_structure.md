# **Таблица: user**

Содержит информацию о пользователях.

```
id (UUID, PK)
email (уникальный)
password
username
firstName
lastName
photoUrl
telegramId
role (обычный/премиум)
created_at
tupdated_at

```

## **Таблица: dish**

Хранит информацию о блюдах.

```
id (UUID, PK)
title
query
ingredients (JSON)
calories
cookingTimeSeconds
difficultyLevel
imgUrl
isImageGenerated

```

## **Таблица: recipe**

Хранит информацию о рецептах, связанных с блюдами.

```
id (UUID, PK)
recipe (JSON)
dishId (FK → dish)

```

## **Таблица: favorites**

Связь пользователей с их избранными рецептами.

```
id (UUID, PK)
createdAt
tuserId (FK → user)
recipeId (FK → recipe)

```

## **Таблица: search**

Хранит информацию о поисковых запросах пользователей.

```
id (UUID, PK)
createdAt
updatedAt
text
uriText
valid (boolean)
view
reason

```

## **Таблица: chat_messages**

Хранит переписку пользователей с AI.

```
id (UUID, PK)
user_id (FK → user)
recipe_id (FK → recipe)
message
response
created_at

```

---

Этот документ фиксирует структуру базы данных. Следующий этап – разработка MVP согласно PRD и технической документации.
