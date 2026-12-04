import { Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import {
  OnGatewayConnection,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import { createAdapter } from "@socket.io/redis-adapter";
import Redis from "ioredis";
import { Server, Socket } from "socket.io";
import { ClinicAccessPayload } from "../common/tokens";
import { RealtimeService } from "./realtime.service";

@WebSocketGateway({
  cors: { origin: true, credentials: true },
  namespace: "/",
})
export class RealtimeGateway
  implements OnGatewayInit, OnGatewayConnection
{
  private readonly logger = new Logger(RealtimeGateway.name);
  private pubClient?: Redis;
  private subClient?: Redis;

  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly realtime: RealtimeService,
  ) {}

  async afterInit(): Promise<void> {
    this.realtime.attach(this);
    const url = this.config.getOrThrow<string>("REDIS_URL");
    this.pubClient = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: null,
    });
    this.subClient = this.pubClient.duplicate();
    await Promise.all([this.pubClient.connect(), this.subClient.connect()]);
    this.ioServer().adapter(createAdapter(this.pubClient, this.subClient));
    this.logger.log("Socket.IO Redis adapter attached");
  }

  async handleConnection(client: Socket): Promise<void> {
    try {
      const token = this.readToken(client);
      const payload = this.jwt.verify<ClinicAccessPayload>(token, {
        secret: this.config.getOrThrow<string>("JWT_ACCESS_SECRET"),
      });
      if (payload.typ !== "clinic" || !payload.clinicId) {
        throw new Error("clinic token required");
      }
      client.data.user = payload;
      await client.join(this.room(payload.clinicId));
    } catch {
      client.emit("error", { message: "Unauthorized" });
      client.disconnect(true);
    }
  }

  emitToClinic(clinicId: string, event: string, payload: Record<string, unknown>): void {
    this.server.to(this.room(clinicId)).emit(event, payload);
  }

  private ioServer(): Server {
    const candidate = this.server as Server & { server?: Server };
    if (typeof candidate.adapter === "function") {
      return candidate;
    }
    if (candidate.server && typeof candidate.server.adapter === "function") {
      return candidate.server;
    }
    throw new Error("Socket.IO server is not available");
  }

  private room(clinicId: string): string {
    return `clinic:${clinicId}`;
  }

  private readToken(client: Socket): string {
    const authToken = client.handshake.auth?.token;
    if (typeof authToken === "string" && authToken.length > 0) {
      return authToken;
    }
    const header = client.handshake.headers.authorization;
    if (typeof header === "string" && header.startsWith("Bearer ")) {
      return header.slice(7);
    }
    const query = client.handshake.query.token;
    if (typeof query === "string" && query.length > 0) {
      return query;
    }
    throw new Error("missing token");
  }
}
