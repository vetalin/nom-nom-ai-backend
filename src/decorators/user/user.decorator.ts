import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { AppContextService } from './app-context.service';
import { createHmac } from 'crypto';

/**
 * Декоратор для получения информации о пользователе.
 * Если пользователь не прошел аутентификацию через guard, пытается извлечь информацию из токена.
 * Поддерживает получение токена как из заголовка Authorization, так и из query параметра authorization для SSE.
 *
 * Использование:
 * @User() user - получает весь объект пользователя
 * @User('id') userId - получает только id пользователя
 */
export const User = createParamDecorator(
  async (data: string, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    let user = request.user;
    let token = null;

    // Если пользователь уже есть в запросе, убедимся что у него есть поле id
    if (user && user.userId && !user.id) {
      user.id = user.userId;
    }

    // Если user отсутствует, пробуем извлечь из токена
    // Сначала проверяем заголовок Authorization
    if (!user && request.headers.authorization) {
      try {
        const authHeader = request.headers.authorization;
        const [type, headerToken] = authHeader.split(' ');

        if ((type === 'Bearer' || type === 'VK') && headerToken) {
          token = headerToken;

          if (type === 'VK') {
            const decodedToken = JSON.parse(
              Buffer.from(token, 'base64').toString(),
            );

            const urlWithParams = Object.entries(decodedToken)
              .filter(([key]) => key.startsWith('vk_'))
              .sort(([key1], [key2]) => key1.localeCompare(key2))
              .map(([key, value]) => `${key}=${value}`)
              .join('&');

            const encodedToken = createHmac(
              'sha256',
              process.env.VK_APP_SECRET_KEY,
            )
              .update(urlWithParams)
              .digest()
              .toString('base64')
              .replace(/\+/g, '-')
              .replace(/\//g, '_')
              .replace(/=$/, '');

            if (encodedToken === token) {
              return 'vk';
            } else {
              throw new UnauthorizedException('Invalid VK token');
            }
          }
        }
      } catch (error) {
        console.error('Ошибка при извлечении токена из заголовка:', error);
      }
    }

    // Если токен не найден в заголовке, проверяем query параметр authorization для SSE
    if (!user && !token && request.query && request.query.authorization) {
      token = request.query.authorization;
    }

    // Если токен найден, пытаемся получить информацию о пользователе
    if (token) {
      try {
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
            } else if (user.userId && !user.id) {
              // Если вернулся объект с userId, но без id, приводим к стандартному формату
              user.id = user.userId;
            }
          } else if (payload) {
            // Если userService недоступен, используем базовые данные из токена
            user = {
              id: payload.sub,
              email: payload.email,
            };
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
