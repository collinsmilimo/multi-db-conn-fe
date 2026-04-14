import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { SignInResponse, User } from '../api/authApi'

const initialState: SignInResponse = {
  user: {
    pk: 0,
    username: '',
    email: '',
    first_name: '',
    last_name: '',
  },
  access: '',
  refresh: '',
  access_expiration: '',
  refresh_expiration: '',
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (
      state,
      action: PayloadAction<{
        user: User
        access: string
        refresh: string
      }>
    ) => {
      const { user, access, refresh } = action.payload
      state.user = user || state.user
      state.access = access || state.access
      state.refresh = refresh || state.refresh
    },
    updateUser: (state, action: PayloadAction<Partial<User>>) => {
      if (state.user) {
        state.user = { ...state.user, ...action.payload }
      }
    },
    logout: (state) => {
      state.user = {
        pk: 0,
        username: '',
        email: '',
        first_name: '',
        last_name: '',
      }
      state.access = ''
      state.refresh = ''
      state.access_expiration = ''
      state.refresh_expiration = ''
    },
    clearAuth: () => {
      return initialState
    },
  },
})

export const { setCredentials, updateUser, logout, clearAuth } = authSlice.actions
export default authSlice.reducer