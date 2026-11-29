<script setup lang="ts">
import type { TiptapEditorProps } from '@/components/tiptap/editor';

import { MinusIcon, PlusIcon } from '@lucide/vue';
import { computed } from 'vue';

import { TooltipWrapper } from '@/components/tiptap/tooltip';
import { Button } from '@/components/ui/button';

import { useZoom } from './use-zoom';

const props = defineProps<
    TiptapEditorProps & {
        direction: 'in' | 'out';
        compact?: boolean;
        showTooltip?: boolean;
    }
>();

const emits = defineEmits<{ applied: [] }>();
const level = defineModel<number>({ required: true });

const { isAvailable, previousPreset, nextPreset, setZoom, focusEditor } = useZoom(
    level,
    () => props.editor,
);
const zoomIn = computed(() => props.direction === 'in');
const preset = computed(() => (zoomIn.value ? nextPreset.value : previousPreset.value));
const label = computed(() => (zoomIn.value ? 'Zoom in' : 'Zoom out'));

async function applyPreset() {
    if (preset.value === undefined || !isAvailable.value) {
        return;
    }

    setZoom(preset.value);
    emits('applied');
    await focusEditor();
}
</script>

<template>
    <TooltipWrapper :show-tooltip="showTooltip">
        <Button
            :aria-label="label"
            :class="compact && 'size-5'"
            :disabled="!isAvailable || preset === undefined"
            size="icon"
            type="button"
            variant="ghost"
            @click="applyPreset"
            @mousedown.prevent
        >
            <component :is="zoomIn ? PlusIcon : MinusIcon" :class="compact && 'size-3.5'" />
        </Button>

        <template #tooltip>{{ label }}</template>
    </TooltipWrapper>
</template>
