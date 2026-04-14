import { z } from "zod"

export const connectionSchema = z.object({
    name: z.string().min(1, "Name is required"),
    db_type: z.string().min(1, "Database type is required"),
    host: z.string().min(1, "Host is required"),
    port: z.number().int().positive("Port must be a positive integer"),
    database_name: z.string().min(1, "Database name is required"),
    username: z.string().min(1, "Username is required"),
    password: z.string().min(1, "Password is required"),
    extra_options: z.string().default("").optional(),
    is_active: z.boolean().default(true).nonoptional(),
})

export type ConnectionFormData = z.infer<typeof connectionSchema>
