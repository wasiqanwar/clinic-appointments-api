import { plainToInstance } from "class-transformer";
import {
  IsInt,
  IsOptional,
  IsString,
  Min,
  MinLength,
  validateSync,
} from "class-validator";

export class EnvironmentVariables {
  @IsString()
  @MinLength(1)
  MONGODB_URI!: string;

  @IsString()
  @MinLength(1)
  REDIS_URL!: string;

  @IsString()
  @MinLength(16)
  JWT_ACCESS_SECRET!: string;

  @IsString()
  @MinLength(16)
  JWT_REFRESH_SECRET!: string;

  @IsString()
  @IsOptional()
  JWT_ACCESS_TTL = "15m";

  @IsString()
  @IsOptional()
  JWT_REFRESH_TTL = "7d";

  @IsInt()
  @Min(1)
  @IsOptional()
  PORT = 3000;

  @IsString()
  @IsOptional()
  WEB_ORIGIN = "http://localhost:3001";

  @IsString()
  @IsOptional()
  LOG_LEVEL = "info";

  @IsString()
  @IsOptional()
  NODE_ENV = "development";

  @IsInt()
  @Min(1)
  @IsOptional()
  AUTH_RATE_LIMIT = 5;

  @IsInt()
  @Min(1)
  @IsOptional()
  API_RATE_LIMIT = 100;
}

export function validateEnv(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, {
    skipMissingProperties: true,
    whitelist: true,
    forbidUnknownValues: false,
  });
  if (errors.length > 0) {
    const messages = errors
      .map((error) => Object.values(error.constraints ?? {}).join(", "))
      .join("; ");
    throw new Error(`Invalid environment: ${messages}`);
  }
  return validated;
}
