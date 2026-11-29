import type { TiptapControlProps } from '@/components/tiptap/editor';
import type { ButtonProps } from '@/components/ui/button';

export { default as DeleteNodeButton } from './DeleteNodeButton.vue';
export * from './use-delete-node';

export interface DeleteNodeButtonProps extends Omit<ButtonProps, 'size'>, TiptapControlProps {
    showLabel?: boolean;
    showTooltip?: boolean;
}
