import { SetMetadata } from "@nestjs/common";
import type { UserRoleValue } from "@krikbuzz/database";
import { ROLES_KEY } from "../auth.constants";

export const Roles = (...roles: UserRoleValue[]) => SetMetadata(ROLES_KEY, roles);
