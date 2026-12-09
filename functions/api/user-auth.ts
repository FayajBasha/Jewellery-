import type { CFContext } from "../_lib/cf-types";
import { handleUserAuth } from "../_lib/handlers";

export const onRequest = (ctx: CFContext) => handleUserAuth(ctx);
