 // engine/core/validation/schemas/teams.schema.ts
import { z } from "zod";
import { optionalField } from "./optional";


export const NewTeams = z.object({
  name:z.string().min(3), 
  description:z.string().trim().min(5), 
});