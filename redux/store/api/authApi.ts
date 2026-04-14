import { baseApi } from './baseApi'

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    signUp: builder.mutation<SignUpResponse, SignUpRequest>({
      query: (credentials) => ({
        url: '/auth/sign-up/',
        method: 'POST',
        body: credentials,
      }),
    }),
    signIn: builder.mutation<SignInResponse, SignInRequest>({
      query: (credentials) => ({
        url: '/auth/login/',
        method: 'POST',
        body: credentials,
      }),
    }),
    refreshToken: builder.mutation<RefreshTokenResponse, RefreshTokenRequest>({
      query: (body) => ({
        url: '/auth/token/refresh/',
        method: 'POST',
        body,
      }),
    }),
    signOut: builder.mutation<SignOutResponse, SignOutRequest>({
      query: (body) => ({
        url: '/auth/logout/',
        method: 'POST',
        body,
      }),
    }),
  }),
})

export const {
  useSignUpMutation,
  useSignInMutation,
  useRefreshTokenMutation,
  useSignOutMutation,
} = authApi

interface SignUpRequest {
  username: string
  email: string
  password: string
  password_confirm: string
  first_name: string
  last_name: string
}

interface SignUpResponse {
  username: string
  email: string
  first_name: string
  last_name: string
}

interface SignInRequest {
  username: string
  password: string
}

export interface User {
  pk: number
  username: string
  email: string
  first_name: string
  last_name: string
}

export interface SignInResponse {
  access: string
  refresh: string
  access_expiration: string
  refresh_expiration: string
  user: User
}

interface RefreshTokenRequest {
  refresh: string
}

interface RefreshTokenResponse {
  access: string
  refresh: string
  access_expiration: string
  refresh_expiration: string
}

interface SignOutRequest {
  refresh: string
}

interface SignOutResponse {
  detail: string
}