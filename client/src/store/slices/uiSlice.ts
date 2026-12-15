import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { offlineCache } from '../../services/offlineCache';

export type SidebarView = 'chats' | 'newChat' | 'newGroup' | 'editGroup' | 'profile';

interface UiState {
  theme: 'dark' | 'light';
  socketConnected: boolean;
  storageMode: string;
  sidebarView: SidebarView;
}

const initialState: UiState = {
  theme: offlineCache.getTheme(),
  socketConnected: false,
  storageMode: 'local-file',
  sidebarView: 'chats',
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleTheme(state) {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      offlineCache.setTheme(state.theme);
    },
    setSocketConnected(state, action: PayloadAction<boolean>) {
      state.socketConnected = action.payload;
    },
    setStorageMode(state, action: PayloadAction<string>) {
      state.storageMode = action.payload;
    },
    setSidebarView(state, action: PayloadAction<SidebarView>) {
      state.sidebarView = action.payload;
    },
  },
});

export const {
  toggleTheme,
  setSocketConnected,
  setStorageMode,
  setSidebarView,
} = uiSlice.actions;

export default uiSlice.reducer;
