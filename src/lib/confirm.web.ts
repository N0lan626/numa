/** Alert.alert ne fait rien sur le Web : on utilise la confirmation du navigateur. */
export function confirmDestructive(title: string, message: string, _action: string, onConfirm: () => void): void {
  if (window.confirm(`${title}\n\n${message}`)) onConfirm();
}
