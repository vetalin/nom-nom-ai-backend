import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-vkontakte';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SocialAuthResponseDto } from '../types/SocialAuthResponse.dto';

@Injectable()
export class VkStrategy extends PassportStrategy(Strategy, 'vkontakte') {
  constructor(private configService: ConfigService) {
    super({
      clientID: configService.get('VK_CLIENT_ID'),
      clientSecret: configService.get('VK_CLIENT_SECRET'),
      callbackURL: configService.get('VK_CALLBACK_URL'),
      scope: ['email'],
      profileFields: ['email', 'first_name', 'last_name', 'photo_100'],
    });
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: any,
    done: Function,
  ): Promise<any> {
    const { id, name, emails, photos } = profile;

    const user: SocialAuthResponseDto = {
      provider: 'vkontakte',
      providerId: id,
      email: emails?.[0]?.value,
      firstName: name.givenName,
      lastName: name.familyName,
      photoUrl: photos?.[0]?.value,
    };

    done(null, user);
  }
}
