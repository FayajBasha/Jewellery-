import type { CFContext } from "../../_lib/cf-types";
import { handleInquiries } from "../../_lib/handlers";

export const onRequest = (ctx: CFContext<{ id: string }>) => {
  const idNum = ctx.params.id ? Number(ctx.params.id) : null;
  return handleInquiries(ctx, idNum);
};
