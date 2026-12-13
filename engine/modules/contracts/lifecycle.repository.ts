import { BaseModel } from "@/engine/lib/db/BaseModel";
import { NextRequest } from "next/server";
 
 

export class LifeCycleContractRepository extends BaseModel<any> {
    protected table = '';
   
 
 

}

export const lifeCycleContractRepository = new LifeCycleContractRepository();