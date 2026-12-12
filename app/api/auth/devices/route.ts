import { fail } from "@/engine/core/http/responses";
import { generaSettingsController } from "@/engine/modules/general/general.controller";
import { NextRequest } from "next/server";

export async function GET(req:NextRequest) { 
  try { 
    return await generaSettingsController.fetchAuthenticatedDevices(req);
  } catch(e) {
    return fail(e);
  }
   
}

export async function POST(req:NextRequest) {  
  try {
    return await generaSettingsController.logoutAndRemoveDevices(req);
  } catch(e) {
    return fail(e);
  }
}