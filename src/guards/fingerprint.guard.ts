import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';

@Injectable()
export class FingerprintGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const fingerprint = request.headers['x-fingerprint'];

    if (!fingerprint) {
      throw new UnauthorizedException('Fingerprint is required');
    }

    return true;
  }
}
