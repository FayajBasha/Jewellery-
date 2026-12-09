import type { CFContext } from "../_lib/cf-types";
import { handleFavorites } from "../_lib/handlers";

export const onRequest = (ctx: CFContext) => handleFavorites(ctx);
