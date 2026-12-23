import type { NextFunction, Request, Response } from "express";
import { randomUUID } from "node:crypto";

import { APP_CONSTANTS } from "@krikbuzz/contracts";

export interface RequestWithId extends Request {
  requestId?: string;
}

const VALID_REQUEST_ID_REGEX = /^[A-Za-z0-9._-]{1,128}$/;

export function requestIdMiddleware(req: RequestWithId, res: Response, next: NextFunction): void {
  const headerValue = req.header(APP_CONSTANTS.DEFAULT_REQUEST_ID_HEADER);
  const requestId =
    headerValue && VALID_REQUEST_ID_REGEX.test(headerValue) ? headerValue : randomUUID();

  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  next();
}
