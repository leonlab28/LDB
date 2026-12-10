// Ablage für die Sitzung auf dem iPhone: Schlüsselbund, nur dieses Gerät (nicht in Backups oder auf neue iPhones),
// lesbar nach dem ersten Entsperren, damit spätere Widgets darauf zugreifen können.
// Die Web-App nutzt stattdessen secrets.web.ts.
import * as SecureStore from 'expo-secure-store';

const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

export const readSecret = (key: string) => SecureStore.getItemAsync(key, OPTIONS);
export const writeSecret = (key: string, value: string) => SecureStore.setItemAsync(key, value, OPTIONS);
export const deleteSecret = (key: string) => SecureStore.deleteItemAsync(key, OPTIONS);
