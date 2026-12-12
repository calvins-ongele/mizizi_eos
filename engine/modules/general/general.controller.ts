import { requireAdmin, requireAuth } from "@/engine/core/http/auth-guard";
import { valid } from "@/engine/core/http/validator";
import { ok, created, fail } from "@/engine/core/http/responses"; 
import { generalRepositorySettings } from "./general.repository";
import { cookies } from "next/headers"; 

export const generaSettingsController = {

    async fetchIntegrations(req:Request, scope:string){
        const auth = await requireAuth(req);
        const data = await generalRepositorySettings.fetchIntegrations(auth.user_company_id??'', scope);
        return ok(data);
    },
    
    async updateIntegrationsData(req:Request) { 
        const auth = await requireAuth(req);
        const form = await req.json(); 
        let response; 
 
        switch (form.action) {
            case 'request_integration':
                if (!valid.string(form.data.providerName)) throw new Error("Invalid service or app name");
                if (form.data.useCase.lengh > 0) {
                    if (!valid.string(form.data.useCase)) throw new Error("Invalid usage");
                }
                response = await generalRepositorySettings.requestIntegration(form, auth.id??'', auth.user_company_id??'');
                break;
            case 'update_request':
                requireAdmin(auth.role??'', true);
                response = await generalRepositorySettings.updateRequestStatus(form);
                break;
            case 'delete_request':
                requireAdmin(auth.role??'', true);
                response = await generalRepositorySettings.delete('id=?', [form.id]);
                break;
            case 'save_credentials':
                response = await generalRepositorySettings.saveCredentials(form, auth.user_company_id??'', auth.id??'');
                break;
            case 'toggle_connection':
                response = await generalRepositorySettings.toggleConnection(form);
                break;
            case 'disconnect':
                response = await generalRepositorySettings.toggleConnection(form, 'delete');
                break;
        
            default:
                break;
        }
        

        return created(response);

    },

    async logoutAndRemoveDevices(req:Request) { 
        const context = await generalRepositorySettings.getAuthenticatedContext(req);
        const form = await req.json();
        const {action, id} = form as {action?:string; id?:string};
        if (action === 'revoke_device') {
            if (!id) return fail(new Error('Device ID is required'));
            await generalRepositorySettings.revokeDevice(id); 
        }
        if (action === 'revoke_all_others') {
            await generalRepositorySettings.revokeAllOtherDevices(context.userId??'', context.currentTokenHash);
        }
        if (action === 'revoke_all') {
            await generalRepositorySettings.revokeAllDevices(context.userId??'');
        }

        await generalRepositorySettings.revokeThisDevice(context.currentTokenHash);

        // Remove cookie by setting it expired
        (await cookies()).set("token", "", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
            maxAge: 0,
        }); 

        return ok("Logout successfull");
    },
 
    async fetchAuthenticatedDevices(req:Request) { 
        const context = await generalRepositorySettings.getAuthenticatedContext(req );
        const devs = await generalRepositorySettings.fetchAuthenticatedDevices(context.userId??'', context.currentTokenHash);
        return ok(devs);
    },

    async fetchAvailablePaymentOptions(req:Request) {
        const auth = await requireAuth(req);
        await generalRepositorySettings.getAuthenticatedContext(req); 
    }







    ////////

}