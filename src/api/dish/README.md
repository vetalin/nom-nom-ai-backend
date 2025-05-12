# Dish Generation Module

This module is responsible for generating dishes based on user requests.

## Algorithm flow:

1. User enters a search query, e.g., "vegetarian lunch".

   - A new instance of the Search entity is created and saved to the database.

2. If there are no dishes:

   - The system makes a request to ChatGPT.
   - Receives a structured response with dish data.
   - Saves dishes to the database and links them to the search query.
   - Puts each dish in the image generation queue.

3. If such dishes already exist:

   - The system returns existing dishes from the database.

4. If there are no dishes or not enough of them:
   - New dishes are generated using ChatGPT.

## Main components:

- `DishService` - Main service handling dish generation.
- `DishController` - API controller for dish-related operations.
- `DishEntity` - Database entity for dishes.
- `SearchEntity` - Database entity for search queries.
- `OpenAiService` - Service for ChatGPT interactions.
- `DishImageProcessor` - Background job processor for dish image generation.
