import { userController } from "@/engine/modules/users/user.controller";
import { fail } from "@/engine/core/http/responses";

export async function GET(req: Request) {
  try {
    const searchParams = new URL(req.url).searchParams;
    const limit = searchParams.get("limit") || process.env.NEXT_PUBLIC_DEFAULT_PAGE_LIMIT || "10";
    const page = searchParams.get("page") || "1";
    
    let limitNumber = Number(limit);
    if (Number.isNaN(limitNumber)) {
      limitNumber = Number(process.env.NEX_PUBLIC_DEFAULT_OFFSET);
    }
     
    const newDef = await userController.refundQueue(req, Number(page), limitNumber ); 
    return (newDef); 
  } catch (e) {
    return fail(e);
  }
} 