import type { TiptapEditorProps } from '@/components/tiptap/editor';
import type { ButtonGroupProps } from '@/components/ui/button-group';
import type { PopoverContentProps } from 'reka-ui';

export { default as ZoomControls } from './ZoomControls.vue';
export { default as ZoomSliderControls } from './ZoomSliderControls.vue';
export * from './use-zoom';

export interface ZoomProps extends ButtonGroupProps, TiptapEditorProps {
    getFitZoom?: () => number | undefined;
    showTooltip?: boolean;
    side?: PopoverContentProps['side'];
}
