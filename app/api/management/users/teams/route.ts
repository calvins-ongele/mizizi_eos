import { userController } from "@/engine/modules/users/user.controller";
import { fail } from "@/engine/core/http/responses";
import { NextRequest } from 'next/server';

export async function GET(request: NextRequest) { 
  try {
    const feedback = await userController.fetchTeams(request); 
    return (feedback); 
  } catch (e) {
    return fail(e);
  }
}
