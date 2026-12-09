import type { CFContext } from "../_lib/cf-types";
import { handleCategories } from "../_lib/handlers";

export const onRequest = (ctx: CFContext) => handleCategories(ctx);
