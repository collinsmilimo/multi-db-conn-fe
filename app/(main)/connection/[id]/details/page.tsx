"use client"
import { useGetConnectionQuery, useDeleteConnectionMutation, useTestConnectionMutation } from "@/redux/store/api/connections";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner"

const ConnectionDetails = () => {
    const params = useParams()
    const id = parseInt(params?.id as string) || 0
    const router = useRouter()

    const { data: connection, isLoading, error } = useGetConnectionQuery(id)
    const [deleteConnection, { isLoading: isDeleting }] = useDeleteConnectionMutation()
    const [testConnection, { isLoading: isTesting }] = useTestConnectionMutation()

    const handleDelete = async () => {
        if (confirm("Are you sure you want to delete this connection?")) {
            try {
                await deleteConnection(id).unwrap()
                toast.success("Connection deleted")
                router.push("/")
            } catch (err: unknown) {
                const errorData = err as { data?: { message?: string } };
                toast.error(errorData?.data?.message || "Failed to delete connection")
            }
        }
    }

    const handleTest = async () => {
        try {
            const res = await testConnection(id).unwrap()
            if (res.success) {
                toast.success(`Connection successful! Latency: ${res.latency_ms}ms`)
            } else {
                toast.error("Connection failed")
            }
        } catch (err: unknown) {
            const errorData = err as { data?: { detail?: string } };
            toast.error(errorData?.data?.detail || "Failed to test connection")
        }
    }

    if (isLoading) return <div className="p-8 text-center text-gray-400">Loading connection details...</div>
    if (error || !connection) return <div className="p-8 text-center text-red-500">Failed to load connection</div>

    return (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden max-w-4xl mx-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
                <div className="flex items-center gap-3">
                    <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${connection.is_active ? "bg-green-400" : "bg-gray-300"
                            }`}
                    />
                    <span className="font-bold text-gray-900">{connection.name}</span>
                    <span className="text-xs font-bold text-gray-400 bg-gray-100 px-3 pb-0.5 pt-1 rounded-md -translate-y-0.5 uppercase">
                        {connection.db_type}
                    </span>
                </div>
                <div className="flex items-center gap-3">
                    <StatusDot status={connection.status} label={connection.status_display} />
                    <div className="flex gap-2">
                        <button
                            onClick={handleTest}
                            disabled={isTesting}
                            className="text-xs px-3 py-1.5 cursor-pointer rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 active:scale-95 transition-all disabled:opacity-50"
                        >
                            {isTesting ? "Testing..." : "Test"}
                        </button>
                        <button
                            onClick={() => router.push(`/connection/${id}/edit`)}
                            className="text-xs px-3 py-1.5 cursor-pointer rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 active:scale-95 transition-all"
                        >
                            Edit
                        </button>
                        <button
                            onClick={handleDelete}
                            disabled={isDeleting}
                            className="text-xs px-3 py-1.5 cursor-pointer rounded-lg border border-red-100 text-red-500 hover:bg-red-50 active:scale-95 transition-all disabled:opacity-50"
                        >
                            {isDeleting ? "Deleting..." : "Delete"}
                        </button>
                    </div>
                </div>
            </div>

            <div className="px-5 py-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
                    <Field label="Host" value={`${connection.host}:${connection.port}`} />
                    <Field label="Database" value={connection.database_name} />
                    <Field label="Username" value={connection.username} />
                    <Field label="Database Type" value={connection.db_type_display} />
                    {
                        connection.extra_options && <Field label="Extra options" value={connection.extra_options} />
                    }
                    <Field
                        label="Last tested"
                        value={
                            connection.last_tested_at
                                ? new Date(connection.last_tested_at).toLocaleString()
                                : "Never"
                        }
                    />
                    <Field
                        label="Created At"
                        value={new Date(connection.created_at).toLocaleString()}
                    />
                    <Field
                        label="Last Updated"
                        value={new Date(connection.updated_at).toLocaleString()}
                    />
                    {connection.last_error && (
                        <div className="col-span-1 sm:col-span-2 bg-red-50 p-3 rounded-lg border border-red-100">
                            <p className="text-xs text-red-400 mb-1 font-bold">Last error</p>
                            <p className="text-sm text-red-600 font-mono break-all">{connection.last_error}</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

export default ConnectionDetails

function StatusDot({ status, label }: { status: string; label: string }) {
    const isOk = status.toLowerCase() === "active" || status.toLowerCase() === "ok";
    const isError = status.toLowerCase() === "error" || status.toLowerCase() === "failed";

    const color = isOk ? "bg-green-400" : isError ? "bg-red-400" : "bg-amber-400";
    const text = isOk ? "text-green-700" : isError ? "text-red-700" : "text-amber-700";

    return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${text} translate-y-0.5 mr-2`}>
            <span className={`w-2 h-2 rounded-full ${color}`} />
            <p className="font-bold">{label}</p>
        </span>
    );
}

function Field({ label, value }: { label: string; value: string }) {
    return (
        <div>
            <p className="text-xs text-gray-400 mb-0.5 font-bold">{label}</p>
            <p className="text-sm text-gray-800 break-all">{value || "—"}</p>
        </div>
    );
}