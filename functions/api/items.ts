import type { CFContext } from "../_lib/cf-types";
import { handleItems } from "../_lib/handlers";

export const onRequest = (ctx: CFContext) => handleItems(ctx, null);
