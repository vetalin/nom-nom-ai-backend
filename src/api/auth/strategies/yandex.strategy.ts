import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-yandex';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SocialAuthResponseDto } from '../types/SocialAuthResponse.dto';

@Injectable()
export class YandexStrategy extends PassportStrategy(Strategy, 'yandex') {
  constructor(private configService: ConfigService) {
    super({
      clientID: configService.get('YANDEX_CLIENT_ID'),
      clientSecret: configService.get('YANDEX_CLIENT_SECRET'),
      callbackURL: configService.get('YANDEX_CALLBACK_URL'),
    });
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: any,
    done: Function,
  ): Promise<any> {
    const user: SocialAuthResponseDto = {
      provider: 'yandex',
      providerId: profile.id,
      email: profile.emails[0].value,
      firstName: profile.name?.givenName,
      lastName: profile.name?.familyName,
      photoUrl: profile._json?.default_avatar_id
        ? `https://avatars.yandex.net/get-yapic/${profile._json.default_avatar_id}/islands-200`
        : undefined,
    };

    done(null, user);
  }
}
