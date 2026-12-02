import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { UserAccessPayload } from "../tokens";

@Injectable()
export class UserTokenGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ user?: UserAccessPayload }>();
    const user = request.user;
    if (!user || user.typ !== "user") {
      throw new UnauthorizedException("A user access token is required");
    }
    return true;
  }
}
