import { notifications } from '@mantine/notifications';

/** 알림은 15초 뒤 오른쪽으로 사라진다 (마우스를 올려 두면 멈춤) */
export const TOAST_MS = 15000;

export const toast = (message: string) => notifications.show({ message, autoClose: TOAST_MS });

export const toastError = (e: unknown) =>
  notifications.show({ message: e instanceof Error ? e.message : String(e), color: 'red', autoClose: TOAST_MS });
