import type { CFContext } from "../_lib/cf-types";
import { handleAdminAuth } from "../_lib/handlers";

export const onRequest = (ctx: CFContext) => handleAdminAuth(ctx);
