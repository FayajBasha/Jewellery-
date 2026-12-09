import type { CFContext } from "../../_lib/cf-types";
import { handleServeImage } from "../../_lib/handlers";

export const onRequest = (ctx: CFContext<{ key: string }>) => handleServeImage(ctx);
