import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { offlineCache } from '../../services/offlineCache';

interface UiState {
  theme: 'dark' | 'light';
  socketConnected: boolean;
  storageMode: string;
  showNewChatModal: boolean;
  showNewGroupModal: boolean;
  showGroupInfoDrawer: boolean;
  showProfileDrawer: boolean;
}

const initialState: UiState = {
  theme: offlineCache.getTheme(),
  socketConnected: false,
  storageMode: 'local-file',
  showNewChatModal: false,
  showNewGroupModal: false,
  showGroupInfoDrawer: false,
  showProfileDrawer: false,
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
    setShowNewChatModal(state, action: PayloadAction<boolean>) {
      state.showNewChatModal = action.payload;
    },
    setShowNewGroupModal(state, action: PayloadAction<boolean>) {
      state.showNewGroupModal = action.payload;
    },
    setShowGroupInfoDrawer(state, action: PayloadAction<boolean>) {
      state.showGroupInfoDrawer = action.payload;
    },
    setShowProfileDrawer(state, action: PayloadAction<boolean>) {
      state.showProfileDrawer = action.payload;
    },
  },
});

export const {
  toggleTheme,
  setSocketConnected,
  setStorageMode,
  setShowNewChatModal,
  setShowNewGroupModal,
  setShowGroupInfoDrawer,
  setShowProfileDrawer,
} = uiSlice.actions;

export default uiSlice.reducer;
