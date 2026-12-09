import type { CFContext } from "../_lib/cf-types";
import { handleInquiries } from "../_lib/handlers";

export const onRequest = (ctx: CFContext) => handleInquiries(ctx, null);
