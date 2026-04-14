import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import type { RootState } from '../index'
import type { BaseQueryApi, FetchArgs } from '@reduxjs/toolkit/query'
import { User } from './authApi'

// Define endpoints that should NOT include auth token
const PUBLIC_ENDPOINTS = [
  'requestOtp',
  'verifyOtp',
  'refreshToken'
]

// Helper function to check if endpoint is public
const isPublicEndpoint = (url: string): boolean => {
  return PUBLIC_ENDPOINTS.some(endpoint =>
    url.includes(endpoint) || url.startsWith(endpoint)
  )
}

// Base query with auth token
const baseQuery = fetchBaseQuery({
  baseUrl: process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000',
  prepareHeaders: (headers, { getState, endpoint }) => {
    // Get the full URL from the request
    const url = typeof endpoint === 'string' ? endpoint : ''

    // Only add auth token if it's not a public endpoint
    if (!isPublicEndpoint(url)) {
      const accessToken = (getState() as RootState).auth.access
      if (accessToken) {
        headers.set('authorization', `Bearer ${accessToken}`)
      }
    }

    // Only set content-type to application/json if it's not already set
    // This allows FormData requests to set their own content-type
    if (!headers.has('content-type')) {
      headers.set('content-type', 'application/json')
    }

    return headers
  },
})

// Base query with re-authentication
const baseQueryWithReauth = async (args: string | FetchArgs, api: BaseQueryApi, extraOptions: object) => {
  const transformedArgs = args

  let result = await baseQuery(transformedArgs, api, extraOptions)

  // let result = await baseQuery(args, api, extraOptions)

  if (result.error && result.error.status === 401) {
    // Try to refresh token
    const refreshToken = (api.getState() as RootState).auth.refresh

    if (refreshToken) {
      const refreshResult = await baseQuery(
        {
          url: '/auth/token/refresh',
          method: 'POST',
          body: { refresh: refreshToken },
        },
        api,
        extraOptions
      )

      if (refreshResult.data) {
        // Update tokens
        const { setCredentials } = await import('../slices/authSlice')
        api.dispatch(setCredentials(refreshResult.data as { user: User, access: string, refresh: string }))

        // Retry original request
        result = await baseQuery(args, api, extraOptions)
      } else {
        // Refresh failed, logout user
        const { logout } = await import('../slices/authSlice')
        api.dispatch(logout())
      }
    }
  }

  return result
}

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Connections'],
  endpoints: () => ({}),
  // Cache for 5 minutes to prevent re-fetching
  keepUnusedDataFor: 300,
  // Only refetch on window focus once per 60 seconds
  refetchOnFocus: true,
})