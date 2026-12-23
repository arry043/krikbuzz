import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { RequestWithId } from "../middleware/request-id.middleware";

export const RequestId = createParamDecorator((_data: unknown, ctx: ExecutionContext): string => {
  const req = ctx.switchToHttp().getRequest<RequestWithId>();
  return req.requestId ?? "unknown";
});
