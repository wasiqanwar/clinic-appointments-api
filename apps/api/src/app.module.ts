import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";
import { MongooseModule } from "@nestjs/mongoose";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { LoggerModule } from "nestjs-pino";
import { validateEnv } from "./config/env";
import { RedisModule } from "./common/redis/redis.module";
import { RedisService } from "./common/redis/redis.service";
import { RedisThrottlerStorage } from "./common/redis/redis-throttler.storage";
import { JwtAuthGuard } from "./common/guards/jwt-auth.guard";
import { HealthModule } from "./health/health.module";
import { AuthModule } from "./auth/auth.module";
import { UsersModule } from "./users/users.module";
import { ClinicsModule } from "./clinics/clinics.module";
import { MembersModule } from "./members/members.module";
import { PatientsModule } from "./patients/patients.module";
import { AppointmentsModule } from "./appointments/appointments.module";
import { AuditModule } from "./audit/audit.module";
import { RealtimeModule } from "./realtime/realtime.module";

function requestPath(context: { switchToHttp: () => { getRequest: () => { url?: string; originalUrl?: string; path?: string } } }): string {
  const request = context.switchToHttp().getRequest();
  return request.originalUrl ?? request.url ?? request.path ?? "";
}

function isAuthLimitPath(context: { switchToHttp: () => { getRequest: () => { url?: string; originalUrl?: string; path?: string } } }): boolean {
  const path = requestPath(context).split("?")[0];
  return path === "/auth/login" || path === "/auth/register" || path.endsWith("/auth/login") || path.endsWith("/auth/register");
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        pinoHttp: {
          level: config.get("LOG_LEVEL") ?? "info",
          autoLogging: config.get("NODE_ENV") !== "test",
          transport:
            config.get("NODE_ENV") === "development"
              ? { target: "pino-pretty", options: { singleLine: true } }
              : undefined,
        },
      }),
    }),
    JwtModule.register({ global: true }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>("MONGODB_URI"),
      }),
    }),
    RedisModule,
    ThrottlerModule.forRootAsync({
      imports: [RedisModule],
      inject: [ConfigService, RedisService],
      useFactory: (config: ConfigService, redis: RedisService) => ({
        throttlers: [
          {
            name: "default",
            ttl: 60000,
            limit: Number(config.get("API_RATE_LIMIT") ?? (config.get("NODE_ENV") === "test" ? 1000 : 100)),
            skipIf: (context) => isAuthLimitPath(context),
          },
          {
            name: "auth",
            ttl: 60000,
            limit: Number(config.get("AUTH_RATE_LIMIT") ?? (config.get("NODE_ENV") === "test" ? 1000 : 5)),
            skipIf: (context) => {
              if (
                process.env.NODE_ENV === "test" &&
                process.env.ENABLE_AUTH_RATE_LIMIT !== "true"
              ) {
                return true;
              }
              return !isAuthLimitPath(context);
            },
          },
        ],
        storage: new RedisThrottlerStorage(redis),
      }),
    }),
    HealthModule,
    UsersModule,
    AuthModule,
    ClinicsModule,
    MembersModule,
    PatientsModule,
    AppointmentsModule,
    AuditModule,
    RealtimeModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})

export class AppModule {}
