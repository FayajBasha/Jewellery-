import type { CFContext } from "../_lib/cf-types";
import { handleVisuals } from "../_lib/handlers";

export const onRequest = (ctx: CFContext) => handleVisuals(ctx);
