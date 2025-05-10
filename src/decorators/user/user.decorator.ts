import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { AppContextService } from './app-context.service';
import { checkToken } from './vk-token';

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

    // If user already exists in request, make sure it has an id field
    if (user && user.userId && !user.id) {
      user.id = user.userId;
    }

    // If user is missing, try to extract from token
    // First check Authorization header
    if (!user && request.headers.authorization) {
      try {
        const authHeader = request.headers.authorization;
        const [type, headerToken] = authHeader.split(' ');

        if ((type === 'Bearer' || type === 'VK') && headerToken) {
          token = headerToken;

          if (type === 'VK') {
            if (checkToken(token)) {
              return 'vk';
            } else {
              throw new UnauthorizedException('Invalid VK token');
            }
          }
        }
      } catch (error) {
        console.error('Error extracting token from header:', error);
      }
    }

    // If token not found in header, check query param authorization for SSE
    if (!user && !token && request.query && request.query.authorization) {
      token = request.query.authorization;
    }

    // If token found, try to get user information
    if (token) {
      try {
        // Get services from static storage
        const jwtService = AppContextService.getJwtService();
        const userService = AppContextService.getUserService();

        if (jwtService) {
          // Decode JWT token
          const payload = jwtService.decode(token);

          if (payload && payload.sub && userService) {
            // Get full user information
            user = await userService.findById(payload.sub);

            // If unable to get user, use data from payload
            if (!user) {
              user = {
                id: payload.sub,
                email: payload.email,
              };
            } else if (user.userId && !user.id) {
              // If returned object has userId but no id, convert to standard format
              user.id = user.userId;
            }
          } else if (payload) {
            // If userService is not available, use basic data from token
            user = {
              id: payload.sub,
              email: payload.email,
            };
          }
        }
      } catch (error) {
        console.error('Error extracting user from token:', error);
      }
    }

    // Return requested field or entire user object
    return data ? user?.[data] : user;
  },
);
