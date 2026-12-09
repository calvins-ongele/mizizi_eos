import { valid } from "@/engine/core/http/validator";
import { ok, created, fail } from "@/engine/core/http/responses"; 
import { requireAuth, requireAdmin } from "@/engine/core/http/auth-guard"; 
import { superAdminRepository } from "./superadmin.repository";


export const superAdminController = { 

    async createPermissions(req:Request) { 
        const auth = await requireAuth(req);
        requireAdmin(auth.role??'', true);
        const form = await req.json();
        const id = form.id??'';
        const name = form.name??'';
        const action = form.action??'';
        const description = form.description??'';

        if (!valid.string(name)) return fail('Incorrect name');
        const actions = ['edit', 'create'];
        if (!actions.includes(action)) return fail('Something went wrong..');
        
        const data = {id, name, action, description };

        const create = await superAdminRepository.createPermission(data);
        if (create === false) return fail(new Error('The permission already exists'));
        return created(create);
    },

    async fetchPermissions(req:Request) {
        const auth = await requireAuth(req); 
        const perm = await superAdminRepository.fetchPermissions(); 
        return ok(perm);
    },

    async deletePermissions(req:Request) {
        const auth = await requireAuth(req); 
        requireAdmin(auth.role??'', true);
        const {id} = await req.json();
        const perm = await superAdminRepository.delete('id = ?', [id]); 
        return ok(perm);
    },
 
    async createIntegrationCategory(req:Request) { 
        const auth = await requireAuth(req); 
        requireAdmin(auth.role??'', true);
        const form = await req.json();
        const scope = form.scoper ??'';
        const action = form.action ?? '';
        const data = form.data;
        const request = await superAdminRepository.createIntegrationCategory(form);
        return created(request);
    },
    async fetchIntegrationCategory(req:Request) { 
        const auth = await requireAuth(req); 
        requireAdmin(auth.role??'', true);
        const request = await superAdminRepository.fetchIntegrationCategory();
        return ok(request);
    }
    
    

};