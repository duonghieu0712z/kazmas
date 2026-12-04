import { dismissErrorToast, showErrorToast } from '@/components/ui/toast';

const WORLD_ERROR_TOAST = 'world-error';

export function showWorldError(title: string, description: string) {
    showErrorToast(WORLD_ERROR_TOAST, title, description);
}

export function dismissWorldError() {
    dismissErrorToast(WORLD_ERROR_TOAST);
}
