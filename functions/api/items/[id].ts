import type { CFContext } from "../../_lib/cf-types";
import { handleItems } from "../../_lib/handlers";

export const onRequest = (ctx: CFContext<{ id: string }>) => {
  const idNum = ctx.params.id ? Number(ctx.params.id) : null;
  return handleItems(ctx, idNum);
};
