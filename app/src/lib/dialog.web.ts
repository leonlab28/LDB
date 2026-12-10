// Systemdialoge der Web-App: Safari zeigt alert/confirm als native iOS-Dialoge, auch auf dem Home-Bildschirm.

export function showError(title: string, message: string) {
  window.alert(`${title}\n\n${message}`);
}

/** Rückfrage vor einer Aktion, die sich nicht rückgängig machen lässt. */
export function confirmDestructive(title: string, message: string, _action: string, onConfirm: () => void) {
  if (window.confirm(`${title}\n\n${message}`)) onConfirm();
}
