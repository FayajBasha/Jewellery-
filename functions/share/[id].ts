import type { CFContext } from "../_lib/cf-types";
import { handleShareItem } from "../_lib/handlers";

export const onRequest = (ctx: CFContext<{ id: string }>) => handleShareItem(ctx);
