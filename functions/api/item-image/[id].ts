import type { CFContext } from "../../_lib/cf-types";
import { handleItemCoverImage } from "../../_lib/handlers";

export const onRequest = (ctx: CFContext<{ id: string }>) => handleItemCoverImage(ctx);
