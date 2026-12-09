import type { CFContext } from "../_lib/cf-types";
import { handleUploadImage } from "../_lib/handlers";

export const onRequest = (ctx: CFContext) => handleUploadImage(ctx);
