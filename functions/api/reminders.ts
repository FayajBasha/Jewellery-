import type { CFContext } from "../_lib/cf-types";
import { handleReminders } from "../_lib/handlers";

export const onRequest = (ctx: CFContext) => handleReminders(ctx);
