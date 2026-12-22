import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { privacyStorage } from './privacy-context';

/** Says who is looking for the rest of the request. Runs after the auth guards set `req.user`. */
@Injectable()
export class PrivacyContextInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const userId: string | undefined =
      context.getType() === 'http' ? context.switchToHttp().getRequest().user?.id : undefined;
    return new Observable((subscriber) =>
      privacyStorage.run({ viewerId: userId, actorId: userId }, () => next.handle().subscribe(subscriber)),
    );
  }
}
