import { posController } from "@/engine/modules/pos/pos.controller";
import { fail, ok } from "@/engine/core/http/responses";
import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
   const searchParams = request.nextUrl.searchParams;
  const page = searchParams.get('page');
  let limit = searchParams.get('limit') ?? ''; 
  const search = searchParams.get('search') ?? ''; 
  const status = searchParams.get('status') ?? ''; 
  const date = searchParams.get('date') ?? '';  
 
  let limitNumber = Number(limit);
  if (Number.isNaN(limitNumber)) {
    limitNumber = Number(process.env.NEX_PUBLIC_DEFAULT_OFFSET);
  }  
  const data = {
    request, page:Number(page??1), limit:limitNumber, search, status, date
  };

  try {
    const feedback = await posController.fetchSales(data); 
    return (feedback); 
  } catch (e) {
    return fail(e);
  }
}
