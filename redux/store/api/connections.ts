import { baseApi } from './baseApi'

export const connectionsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getConnections: builder.query<GetConnectionsResponse[], void>({
      query: () => '/connections/',
      providesTags: ['Connections'],
    }),
    getConnection: builder.query<CreatePatchConnectionResponse, number>({
      query: (id) => `/connections/${id}`,
      providesTags: ['Connections'],
    }),
    createConnection: builder.mutation<CreatePatchConnectionResponse, CreatePatchConnectionRequest>({
      query: (data) => ({
        url: '/connections/',
        method: 'POST',
        body: data,
      }),
      invalidatesTags: ['Connections'],
    }),
    updateConnection: builder.mutation<CreatePatchConnectionResponse, { id: number, data: CreatePatchConnectionRequest }>({
      query: ({ id, data }) => ({
        url: `/connections/${id}/`,
        method: 'PATCH',
        body: data,
      }),
      invalidatesTags: ['Connections'],
    }),
    deleteConnection: builder.mutation<void, number>({
      query: (id) => ({
        url: `/connections/${id}/`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Connections'],
    }),
    getDatabases: builder.query<GetDatabasesResponse, number>({
      query: (id) => `/connections/${id}/databases/`,
      providesTags: ['Connections'],
    }),
    testConnection: builder.mutation<TestConnectionResponse, number>({
      query: (id) => ({
        url: `/connections/${id}/test/`,
        method: 'POST',
      }),
      invalidatesTags: ['Connections'],
    }),
    getTables: builder.query<GetTablesResponse, { id: number, database: string }>({
      query: ({ id, database }) => `/connections/${id}/tables/?database=${database}`,
      providesTags: ['Connections'],
    }),
    getSchema: builder.query<GetSchemaResponse, { id: number, database: string, table: string }>({
      query: ({ id, database, table }) => `/connections/${id}/schema/?database=${database}&table=${table}`,
      providesTags: ['Connections'],
    }),
    runQuery: builder.mutation<RunQueryResponse, { id: number, body: RunQueryRequest }>({
      query: ({ id, body }) => ({
        url: `/connections/${id}/query/`,
        method: 'POST',
        body: body
      }),
      invalidatesTags: ['Connections'],
    }),
  }),
})

export const {
  useGetConnectionsQuery,
  useGetConnectionQuery,
  useCreateConnectionMutation,
  useUpdateConnectionMutation,
  useDeleteConnectionMutation,
  useLazyGetDatabasesQuery,
  useLazyGetSchemaQuery,
  useLazyGetTablesQuery,
  useRunQueryMutation,
  useTestConnectionMutation,
} = connectionsApi

export interface GetConnectionsResponse {
  id: number,
  name: string,
  db_type: string,
  db_type_display: string,
  host: string,
  port: number,
  database_name: string,
  status: string,
  status_display: string,
  is_active: boolean,
  last_tested_at: string,
  updated_at: string
}

export interface CreatePatchConnectionRequest {
  name: string,
  db_type: string,
  host: string,
  port: number,
  database_name: string,
  username: string,
  password: string,
  extra_options?: string,
  is_active: boolean
}

export interface CreatePatchConnectionResponse {
  id: number,
  name: string,
  db_type: string,
  db_type_display: string,
  host: string,
  port: number,
  database_name: string,
  username: string,
  extra_options: string,
  status: string,
  status_display: string,
  last_tested_at: string,
  last_error: string,
  is_active: boolean,
  created_at: string,
  updated_at: string
}

interface GetDatabasesResponse {
  connection_id: number,
  databases: string[]
}

interface TestConnectionResponse {
  connection_id: number,
  connection_name: string,
  success: boolean,
  latency_ms: number,
  server_version: string,
  current_database: string,
  current_user: string,
}

interface GetTablesResponse {
  connection_id: number,
  database: string,
  tables: string[]
}

export interface Columns {
  name: string,
  type: string,
  nullable: boolean,
  default?: unknown,
  key: string,
  extra: string
}

export interface GetSchemaResponse {
  connection_id: number,
  table: string,
  database: string,
  columns: Columns[]
}

interface RunQueryRequest {
  query: string,
  log: boolean
}

export interface RunQueryResponse {
  rows?: unknown[][],
  columns?: string[],
  row_count?: number,
  affected_rows?: number,
  connection_id: number,
  duration_ms: number,
}