"use client"
import { useGetConnectionsQuery } from "@/redux/store/api/connections";
import Link from "next/link";
import { Plus } from "lucide-react";

export default function Home() {
  const { data: connections, isLoading, error } = useGetConnectionsQuery()

  if (isLoading) return <div className="p-8 text-center text-gray-400">Loading connections...</div>
  if (error) return <div className="p-8 text-center text-red-500">Failed to load connections</div>

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Connections</h1>
        <Link
          href="/connection/new"
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
        >
          <Plus className="size-4" />
          Add Connection
        </Link>
      </div>

      {!connections || connections.length === 0 ? (
        <div className="border-2 border-dashed border-gray-200 rounded-xl p-12 text-center">
          <p className="text-gray-400 mb-4">No connections found. Add your first database connection to get started.</p>
          <Link
            href="/connection/new"
            className="inline-flex items-center gap-2 px-4 py-2 border border-blue-600 text-blue-600 rounded-lg text-sm font-medium hover:bg-blue-50 transition-colors"
          >
            <Plus className="size-4" />
            Add Connection
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {connections.map((conn) => (
            <Link
              key={conn.id}
              href={`/connection/${conn.id}/details`}
              className="group bg-white p-5 rounded-xl border border-gray-200 hover:border-blue-400 hover:shadow-sm transition-all"
            >
              <div className="flex justify-between items-start mb-3">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${conn.is_active ? 'bg-green-400' : 'bg-gray-300'}`} />
                  <h3 className="font-bold text-gray-900 truncate max-w-[150px]">{conn.name}</h3>
                </div>
                <span className="text-[10px] font-bold uppercase py-0.5 px-2 bg-gray-100 text-gray-500 rounded">
                  {conn.db_type}
                </span>
              </div>
              <p className="text-xs text-gray-500 mb-4 truncate">{conn.host}</p>
              <div className="flex justify-between items-center text-[11px]">
                <span className={`font-semibold ${conn.status === 'ok' ? 'text-green-600' :
                    conn.status === 'error' ? 'text-red-600' : 'text-amber-600'
                  }`}>
                  {conn.status_display}
                </span>
                <span className="text-gray-400">
                  {conn.database_name}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
