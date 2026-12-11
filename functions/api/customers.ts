import type { CFContext } from "../_lib/cf-types";
import { handleCustomers } from "../_lib/handlers";

export const onRequest = (ctx: CFContext) => handleCustomers(ctx);
