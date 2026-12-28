import AsyncStorage from '@react-native-async-storage/async-storage';
import { DraftQueueStore } from './draftQueue';

export const lotDraftQueue = new DraftQueueStore({
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeItem: (key) => AsyncStorage.removeItem(key),
});
