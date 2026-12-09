import { requireAdmin, requireAuth } from "@/engine/core/http/auth-guard";
import { valid } from "@/engine/core/http/validator";
import { ok, created } from "@/engine/core/http/responses"; 
import { generalRepositorySettings } from "./general.repository";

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
        
            default:
                break;
        }
        

        return created(response);

    }







    ////////

}