<script setup lang="ts">
import type { DeleteNodeButtonProps } from '.';

import { reactiveOmit } from '@vueuse/core';

import { TooltipWrapper } from '@/components/tiptap/tooltip';
import { Button } from '@/components/ui/button';

import { useDeleteNode } from './use-delete-node';

const props = withDefaults(defineProps<DeleteNodeButtonProps>(), {
    variant: 'ghost',
    hideWhenUnavailable: false,
    showLabel: false,
    showTooltip: true,
});

const emits = defineEmits<{
    'update:executed': [];
}>();

const { isVisible, canExecute, label, icon, handleDeleteNode } = useDeleteNode({
    editor: () => props.editor,
    hideWhenUnavailable: () => props.hideWhenUnavailable,
    onExecuted: () => emits('update:executed'),
});

const delegatedProps = reactiveOmit(
    props,
    'editor',
    'hideWhenUnavailable',
    'showLabel',
    'showTooltip',
);
</script>

<template>
    <TooltipWrapper v-if="isVisible" :show-tooltip="showTooltip">
        <Button
            :aria-label="label"
            class="text-editor-toolbar-foreground"
            v-bind="delegatedProps"
            :disabled="!canExecute"
            :size="showLabel ? 'default' : 'icon'"
            type="button"
            @click="handleDeleteNode"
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
