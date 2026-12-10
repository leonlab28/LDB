// Systemdialoge. In der Web-App zeigt react-native-web für Alert nichts an, dort gilt dialog.web.ts.
import { Alert } from 'react-native';

export function showError(title: string, message: string) {
  Alert.alert(title, message);
}

/** Rückfrage vor einer Aktion, die sich nicht rückgängig machen lässt. */
export function confirmDestructive(title: string, message: string, action: string, onConfirm: () => void) {
  Alert.alert(title, message, [
    { text: 'Abbrechen', style: 'cancel' },
    { text: action, style: 'destructive', onPress: onConfirm },
  ]);
}
