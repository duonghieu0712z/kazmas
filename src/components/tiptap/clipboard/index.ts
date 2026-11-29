import type { ClipboardAction } from './use-clipboard';
import type { TiptapControlProps } from '@/components/tiptap/editor';
import type { ButtonProps } from '@/components/ui/button';

export { default as ClipboardButton } from './ClipboardButton.vue';
export * from './use-clipboard';

export interface ClipboardButtonProps extends Omit<ButtonProps, 'size'>, TiptapControlProps {
    action: ClipboardAction;
    disabled?: boolean;
    showLabel?: boolean;
    showTooltip?: boolean;
}
