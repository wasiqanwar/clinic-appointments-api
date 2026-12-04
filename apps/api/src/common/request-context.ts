import { randomUUID } from "crypto";
import { NextFunction, Request, Response } from "express";

export type RequestWithId = Request & { requestId: string };

export function requestIdMiddleware(
  req: RequestWithId,
  res: Response,
  next: NextFunction,
): void {
  const header = req.header("x-request-id");
  const requestId = header && header.trim().length > 0 ? header.trim() : randomUUID();
  req.requestId = requestId;
  res.setHeader("x-request-id", requestId);
  next();
}
