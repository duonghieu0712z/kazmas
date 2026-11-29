<script setup lang="ts">
import type { ClipboardButtonProps } from '.';

import { reactiveOmit } from '@vueuse/core';

import { TooltipWrapper } from '@/components/tiptap/tooltip';
import { Button } from '@/components/ui/button';

import { useClipboard } from './use-clipboard';

const props = withDefaults(defineProps<ClipboardButtonProps>(), {
    variant: 'ghost',
    hideWhenUnavailable: false,
    showLabel: false,
    showTooltip: true,
});

const emits = defineEmits<{
    'update:executed': [];
    error: [message: string];
}>();

const { isVisible, isAvailable, isPending, label, icon, handleAction } = useClipboard({
    editor: () => props.editor,
    action: () => props.action,
    disabled: () => props.disabled,
    hideWhenUnavailable: () => props.hideWhenUnavailable,
    onExecuted: () => emits('update:executed'),
});

const delegatedProps = reactiveOmit(
    props,
    'editor',
    'action',
    'disabled',
    'hideWhenUnavailable',
    'showLabel',
    'showTooltip',
);

async function handleClick() {
    const actionLabel = label.value;

    try {
        await handleAction();
    } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        emits('error', `${actionLabel} failed. ${detail}`);
    }
}
</script>

<template>
    <TooltipWrapper v-if="isVisible" :show-tooltip="showTooltip">
        <Button
            :aria-disabled="isPending || undefined"
            :aria-label="label"
            :class="[
                'text-editor-toolbar-foreground',
                'aria-disabled:pointer-events-none aria-disabled:text-disabled-foreground!',
            ]"
            v-bind="delegatedProps"
            :disabled="!isAvailable"
            :size="showLabel ? 'default' : 'icon'"
            type="button"
            @click="handleClick"
            @mousedown.prevent
        >
            <slot>
                <component :is="icon" />
            </slot>
            <span v-if="showLabel">{{ label }}</span>
        </Button>

        <template #tooltip>
            {{ label }}
        </template>
    </TooltipWrapper>
</template>
