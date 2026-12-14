import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { apiRequest, ApiError } from '../../services/api';
import { offlineCache } from '../../services/offlineCache';
import type { User } from '../../types/chat';

interface AuthState {
  token: string | null;
  user: User | null;
  loading: boolean;
  error: string | null;
  initialized: boolean;
}

const initialToken = offlineCache.getToken();
const initialUser = offlineCache.getUser();

const initialState: AuthState = {
  token: initialToken,
  user: initialUser,
  loading: false,
  error: null,
  initialized: !initialToken,
};

export const loginUser = createAsyncThunk(
  'auth/login',
  async (payload: { email: string; password: string }, { rejectWithValue }) => {
    try {
      const data = await apiRequest<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      offlineCache.setSession(data.token, data.user);
      return data;
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Login failed');
    }
  }
);

export const registerUser = createAsyncThunk(
  'auth/register',
  async (
    payload: { name: string; email: string; phone?: string; password: string; about?: string },
    { rejectWithValue }
  ) => {
    try {
      const data = await apiRequest<{ token: string; user: User }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      offlineCache.setSession(data.token, data.user);
      return data;
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Registration failed');
    }
  }
);

export const hydrateSession = createAsyncThunk(
  'auth/hydrate',
  async (_, { getState, rejectWithValue }) => {
    const state = getState() as { auth: AuthState };
    const token = state.auth.token;
    if (!token) return null;
    try {
      const data = await apiRequest<{ user: User }>('/auth/me', { token });
      offlineCache.setUser(data.user);
      return data.user;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        offlineCache.clearSession();
        return rejectWithValue('Session expired');
      }
      // Offline mode: keep cached user when network/server is unreachable
      return state.auth.user;
    }
  }
);

export const updateProfile = createAsyncThunk(
  'auth/updateProfile',
  async (
    payload: { name?: string; about?: string; phone?: string; avatarColor?: string },
    { getState, rejectWithValue }
  ) => {
    const state = getState() as { auth: AuthState };
    try {
      const data = await apiRequest<{ user: User }>('/auth/profile', {
        method: 'PATCH',
        token: state.auth.token,
        body: JSON.stringify(payload),
      });
      offlineCache.setUser(data.user);
      return data.user;
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Profile update failed');
    }
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout(state) {
      state.token = null;
      state.user = null;
      state.error = null;
      state.initialized = true;
      offlineCache.clearSession();
    },
    clearAuthError(state) {
      state.error = null;
    },
    setAuthUser(state, action: PayloadAction<User>) {
      state.user = action.payload;
      offlineCache.setUser(action.payload);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.token = action.payload.token;
        state.user = action.payload.user;
        state.initialized = true;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || 'Login failed';
      })
      .addCase(registerUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.loading = false;
        state.token = action.payload.token;
        state.user = action.payload.user;
        state.initialized = true;
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || 'Registration failed';
      })
      .addCase(hydrateSession.fulfilled, (state, action) => {
        state.initialized = true;
        if (action.payload) {
          state.user = action.payload;
        }
      })
      .addCase(hydrateSession.rejected, (state) => {
        state.initialized = true;
        state.token = null;
        state.user = null;
      })
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.user = action.payload;
      });
  },
});

export const { logout, clearAuthError, setAuthUser } = authSlice.actions;
export default authSlice.reducer;
