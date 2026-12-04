import { markRaw } from 'vue';
import { toast } from 'vue-sonner';

import ToastDescription from './ToastDescription.vue';

export type ToastType = 'success' | 'info' | 'warning' | 'error';

export function showToast(id: string, type: ToastType, title: string, description: string) {
    toast[type](title, {
        id,
        description: markRaw(ToastDescription),
        componentProps: { text: description },
        duration: type === 'error' || type === 'warning' ? Infinity : 5000,
    });
}

export function showErrorToast(id: string, title: string, description: string) {
    showToast(id, 'error', title, description);
}

export function dismissErrorToast(id: string) {
    if (toast.getToasts().some((item) => item.id === id)) {
        toast.dismiss(id);
    }
}
