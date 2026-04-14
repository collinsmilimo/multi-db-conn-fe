"use client"
import React, { useEffect } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { connectionSchema, type ConnectionFormData } from '@/lib/validations/connection'
import { useGetConnectionQuery, useUpdateConnectionMutation } from '@/redux/store/api/connections'
import { useParams, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select'

const DB_TYPES = [
    { value: "postgresql", label: "PostgreSQL" },
    { value: "mysql", label: "MySQL" },
    { value: "mongodb", label: "MongoDB" },
];

const EditConnection = () => {
    const params = useParams()
    const id = parseInt(params?.id as string) || 0
    const router = useRouter()

    const { data: connection, isLoading: isFetching } = useGetConnectionQuery(id)
    const [updateConnection, { isLoading: isUpdating }] = useUpdateConnectionMutation()

    const {
        register,
        handleSubmit,
        control,
        reset,
        formState: { errors },
    } = useForm<ConnectionFormData>({
        resolver: zodResolver(connectionSchema),
        defaultValues: {
            db_type: "",
            is_active: true,
            port: 5432,
            extra_options: "",
        }
    })

    useEffect(() => {
        if (connection) {
            reset({
                name: connection.name,
                db_type: connection.db_type,
                host: connection.host,
                port: connection.port,
                database_name: connection.database_name,
                username: connection.username,
                password: "", // Usually we don't return password or want to keep it empty unless changing
                extra_options: connection.extra_options || "",
                is_active: connection.is_active,
            })
        }
    }, [connection, reset])

    const onSubmit = async (data: ConnectionFormData) => {
        try {
            await updateConnection({ id, data }).unwrap()
            toast.success("Connection updated successfully")
            router.push(`/connection/${id}/details`)
        } catch (err: unknown) {
            const errorData = err as { data?: { message?: string } };
            toast.error(errorData?.data?.message || "Failed to update connection")
        }
    }

    if (isFetching) return <div className="p-8 text-center text-gray-400">Loading connection...</div>

    return (
        <div className="max-w-2xl mx-auto">
            <h1 className="text-2xl font-bold mb-6">Edit Connection</h1>
            <form onSubmit={handleSubmit(onSubmit)}>
                <FieldGroup className=''>
                    <Field>
                        <FieldLabel htmlFor="name">Connection name</FieldLabel>
                        <Input
                            id="name"
                            placeholder="My Production DB"
                            {...register("name")}
                        />
                        <FieldError errors={[errors.name]} />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor="db_type">Database type</FieldLabel>
                        <Controller
                            name="db_type"
                            control={control}
                            render={({ field }) => (
                                <Select key={field.value} onValueChange={field.onChange} value={field.value || undefined}>
                                    <SelectTrigger className="w-full">
                                        <SelectValue placeholder="Select database type" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectGroup>
                                            <SelectLabel>Database type</SelectLabel>
                                            {DB_TYPES.map((t) => (
                                                <SelectItem key={t.value} value={t.value}>
                                                    {t.label}
                                                </SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            )}
                        />
                        <FieldError errors={[errors.db_type]} />
                    </Field>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Field>
                            <FieldLabel htmlFor="host">Host</FieldLabel>
                            <Input
                                id="host"
                                placeholder="localhost or 127.0.0.1"
                                {...register("host")}
                            />
                            <FieldError errors={[errors.host]} />
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="port">Port</FieldLabel>
                            <Input
                                id="port"
                                type="number"
                                placeholder="5432"
                                {...register("port", { valueAsNumber: true })}
                            />
                            <FieldError errors={[errors.port]} />
                        </Field>
                    </div>
                    <Field>
                        <FieldLabel htmlFor="database_name">Database name</FieldLabel>
                        <Input
                            id="database_name"
                            placeholder="my_database"
                            {...register("database_name")}
                        />
                        <FieldError errors={[errors.database_name]} />
                    </Field>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Field>
                            <FieldLabel htmlFor="username">Username</FieldLabel>
                            <Input
                                id="username"
                                placeholder="postgres"
                                {...register("username")}
                            />
                            <FieldError errors={[errors.username]} />
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="password">Password</FieldLabel>
                            <Input
                                id="password"
                                type="password"
                                placeholder="Leave blank to keep current"
                                {...register("password")}
                            />
                            <FieldError errors={[errors.password]} />
                        </Field>
                    </div>
                    <Field>
                        <FieldLabel htmlFor="extra_options">Extra options (JSON)</FieldLabel>
                        <Input
                            id="extra_options"
                            placeholder='{"ssl": true}'
                            {...register("extra_options")}
                        />
                        <FieldError errors={[errors.extra_options]} />
                    </Field>
                    <Field orientation="horizontal" className="items-center gap-2">
                        <Controller
                            name="is_active"
                            control={control}
                            render={({ field }) => (
                                <Toggle value={field.value} onChange={field.onChange} />
                            )}
                        />
                        <FieldLabel className="mb-0">Active</FieldLabel>
                    </Field>
                </FieldGroup>
                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-gray-100 mt-4">
                    <button
                        type="submit"
                        disabled={isUpdating}
                        className="px-4 py-2 rounded-lg bg-blue-600 cursor-pointer text-white text-sm font-medium hover:bg-blue-700 active:scale-95 transition-all disabled:opacity-50"
                    >
                        {isUpdating ? "Saving..." : "Save Changes"}
                    </button>
                    <button
                        type="button"
                        onClick={() => router.back()}
                        className="px-4 py-2 rounded-lg border border-gray-200 cursor-pointer text-sm text-gray-600 hover:bg-gray-50 active:scale-95 transition-all"
                    >
                        Cancel
                    </button>
                </div>
            </form>
        </div>
    )
}

export default EditConnection;

function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={value}
            onClick={() => onChange(!value)}
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 ${value ? "bg-blue-500" : "bg-gray-200"}`}
        >
            <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${value ? "translate-x-4" : "translate-x-1"}`} />
        </button>
    );
}