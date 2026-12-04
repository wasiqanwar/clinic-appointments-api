import { Injectable, Logger } from "@nestjs/common";
import { RealtimeGateway } from "./realtime.gateway";

@Injectable()
export class RealtimeService {
  private readonly logger = new Logger(RealtimeService.name);
  private gateway: RealtimeGateway | null = null;

  attach(gateway: RealtimeGateway): void {
    this.gateway = gateway;
  }

  emitAppointment(clinicId: string, event: string, payload: Record<string, unknown>): void {
    this.emit(clinicId, event, payload);
  }

  emitMemberChanged(clinicId: string, payload: Record<string, unknown>): void {
    this.emit(clinicId, "member.changed", payload);
  }

  private emit(clinicId: string, event: string, payload: Record<string, unknown>): void {
    if (!this.gateway) {
      this.logger.debug(`No gateway yet; dropped ${event} for clinic ${clinicId}`);
      return;
    }
    this.gateway.emitToClinic(clinicId, event, payload);
  }
}
