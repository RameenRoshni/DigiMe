
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const ACCESS_TOKEN = 'digime_access_token';
const REFRESH_TOKEN = 'digime_refresh_token';

async function save(key: string, value: string) {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(key, value);
  } else {
    await SecureStore.setItemAsync(key, value);
  }
}

async function get(key: string) {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(key);
  }

  return SecureStore.getItemAsync(key);
}

async function remove(key: string) {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(key);
  } else {
    await SecureStore.deleteItemAsync(key);
  }
}

export const tokenStorage = {
  async saveTokens(access: string, refresh: string) {
    await save(ACCESS_TOKEN, access);
    await save(REFRESH_TOKEN, refresh);
  },

  getAccessToken() {
    return get(ACCESS_TOKEN);
  },

  getRefreshToken() {
    return get(REFRESH_TOKEN);
  },

  async clearTokens() {
    await remove(ACCESS_TOKEN);
    await remove(REFRESH_TOKEN);
  },
};
