import { generaSettingsController } from "@/engine/modules/general/general.controller";
import { fail } from "@/engine/core/http/responses";
import { NextRequest } from 'next/server';

export async function GET(request: NextRequest) {  
   const searchParams = request.nextUrl.searchParams;
  const scope = searchParams.get('scope') ?? '';
  try {
    const feedback = await generaSettingsController.fetchIntegrations(request, scope); 
    return (feedback); 
  } catch (e) {
    return fail(e);
  }
}
export async function POST(request: NextRequest) { 
  try {
    const feedback = await generaSettingsController.updateIntegrationsData(request); 
    return (feedback); 
  } catch (e) {
    return fail(e);
  }
}
