import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ClinicAccessPayload } from "../tokens";

@Injectable()
export class ClinicGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ user?: ClinicAccessPayload }>();
    const user = request.user;
    if (!user || user.typ !== "clinic" || !user.clinicId) {
      throw new UnauthorizedException("A clinic-scoped access token is required");
    }
    return true;
  }
}
