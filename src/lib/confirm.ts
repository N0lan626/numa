import { Alert } from 'react-native';

/** Confirmation d'une action destructive (boutons natifs sur iOS). */
export function confirmDestructive(title: string, message: string, action: string, onConfirm: () => void): void {
  Alert.alert(title, message, [
    { text: 'Annuler', style: 'cancel' },
    { text: action, style: 'destructive', onPress: onConfirm },
  ]);
}
