<script setup lang="ts">
import { ChevronDownIcon } from '@lucide/vue';
import { useResizeObserver } from '@vueuse/core';
import { shallowRef, useId, useTemplateRef, watch } from 'vue';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';

const props = defineProps<{ text: string }>();

const preview = useTemplateRef<HTMLElement>('preview');
const detailsId = useId();
const hasOverflow = shallowRef(false);
const expanded = shallowRef(false);

function updateOverflow() {
    const element = preview.value;
    if (!expanded.value && element) {
        hasOverflow.value = element.scrollHeight > element.clientHeight;
    }
}

useResizeObserver(preview, updateOverflow);
watch(() => props.text, updateOverflow, { flush: 'post' });
</script>

<template>
    <Alert
        :id="detailsId"
        class="block rounded-none border-0 bg-transparent p-0 text-inherit"
        role="group"
    >
        <p v-show="!expanded" ref="preview" class="line-clamp-2 wrap-anywhere whitespace-pre-wrap">
            {{ text }}
        </p>
        <ScrollArea
            v-if="expanded"
            class="**:data-[slot=scroll-area-viewport]:max-h-[min(12rem,25vh)]"
            @pointerdown.stop
        >
            <p class="pr-2 wrap-anywhere whitespace-pre-wrap select-text">{{ text }}</p>
        </ScrollArea>
    </Alert>

    <Button
        v-if="hasOverflow"
        :aria-controls="detailsId"
        :aria-expanded="expanded"
        :aria-label="expanded ? 'Collapse notification details' : 'Expand notification details'"
        class="absolute right-2 bottom-2 size-6 text-popup-muted-foreground"
        size="icon"
        type="button"
        variant="ghost"
        @click="expanded = !expanded"
        @pointerdown.stop
    >
        <ChevronDownIcon class="size-3.5" :class="{ 'rotate-180': expanded }" />
    </Button>
</template>
