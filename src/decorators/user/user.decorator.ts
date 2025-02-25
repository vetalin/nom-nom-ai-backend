import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AppContextService } from './app-context.service';

/**
 * Декоратор для получения информации о пользователе.
 * Если пользователь не прошел аутентификацию через guard, пытается извлечь информацию из токена.
 *
 * Использование:
 * @User() user - получает весь объект пользователя
 * @User('id') userId - получает только id пользователя
 */
export const User = createParamDecorator(
  async (data: string, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    let user = request.user;

    // Если user отсутствует, пробуем извлечь из токена
    if (!user && request.headers.authorization) {
      try {
        // Получаем токен из заголовка
        const authHeader = request.headers.authorization;
        const [type, token] = authHeader.split(' ');

        if (type === 'Bearer' && token) {
          // Получаем сервисы из статического хранилища
          const jwtService = AppContextService.getJwtService();
          const userService = AppContextService.getUserService();

          if (jwtService) {
            // Декодируем JWT токен
            const payload = jwtService.decode(token);

            if (payload && payload.sub && userService) {
              // Получаем полную информацию о пользователе
              user = await userService.findById(payload.sub);

              // Если не удалось получить пользователя, используем данные из payload
              if (!user) {
                user = {
                  id: payload.sub,
                  email: payload.email,
                };
              }
            } else if (payload) {
              // Если userService недоступен, используем базовые данные из токена
              user = {
                id: payload.sub,
                email: payload.email,
              };
            }
          }
        }
      } catch (error) {
        console.error('Ошибка при извлечении пользователя из токена:', error);
      }
    }

    // Возвращаем запрошенное поле или весь объект пользователя
    return data ? user?.[data] : user;
  },
);
