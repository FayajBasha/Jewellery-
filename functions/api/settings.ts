import type { CFContext } from "../_lib/cf-types";
import { handleSettings } from "../_lib/handlers";

export const onRequest = (ctx: CFContext) => handleSettings(ctx);
