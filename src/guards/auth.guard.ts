import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { createHmac } from 'crypto';
import * as process from 'node:process';

type DecodedTokenJson = Record<string, string | number>;
type EncodedSignToken = string;

@Injectable()
export class AuthGuard implements CanActivate {
  logger = new Logger('AuthGuard');

  canActivate(
    context: ExecutionContext,
  ): boolean | Promise<boolean> | Observable<boolean> {
    const request = context.switchToHttp().getRequest();
    const authorization = request.headers.authorization;
    if (!authorization) {
      this.logger.error('No authorization header');
      return false;
    }

    const [bearer, token] = authorization.split(' ');
    if (bearer !== 'VK') {
      this.logger.error('Invalid authorization header');
      return false;
    }

    const decodedTokenJson = this.decodeToken(token);
    const isFreshToken = this.checkTTLToken(decodedTokenJson);
    if (!isFreshToken) {
      this.logger.error('Token is not fresh');
      return false;
    }

    const encodedTokenSignature = this.encodeToken(decodedTokenJson);

    return this.checkSignature(
      encodedTokenSignature,
      decodedTokenJson.sign as string,
    );
  }

  private checkSignature(
    token: EncodedSignToken,
    signFromParams: string,
  ): boolean {
    return token === signFromParams;
  }

  private decodeToken(token: string): DecodedTokenJson {
    try {
      return JSON.parse(atob(token));
    } catch (error) {
      this.logger.error('Invalid token');
      return null;
    }
  }

  private encodeToken(decodedTokenJson: DecodedTokenJson): EncodedSignToken {
    const urlWithParams = Object.entries(decodedTokenJson)
      .filter(([key]) => key.startsWith('vk_'))
      .sort(([key1], [key2]) => key1.localeCompare(key2))
      .map(([key, value]) => `${key}=${value}`)
      .join('&');

    return createHmac('sha256', process.env.VK_APP_SECRET_KEY)
      .update(urlWithParams)
      .digest()
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=$/, '');
  }

  private checkTTLToken(decodedTokenJson: DecodedTokenJson): boolean {
    // one hour
    const ttl = 3600000;
    const timestamp = decodedTokenJson.vk_ts as number;
    return Date.now() - timestamp < ttl;
  }
}
