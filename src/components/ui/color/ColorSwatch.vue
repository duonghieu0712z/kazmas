<script setup lang="ts">
import type { ColorSwatchProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';

import { reactiveOmit, useCurrentElement, useMutationObserver } from '@vueuse/core';
import { formatHex, formatHex8 } from 'culori';
import { ColorSwatch } from 'reka-ui';
import { computed, onMounted, onUpdated, shallowRef } from 'vue';

import { toRgb } from '@/lib/color';
import { cn } from '@/lib/utils';

const props = defineProps<ColorSwatchProps & { class?: HTMLAttributes['class'] }>();

const delegatedProps = reactiveOmit(props, 'class', 'color');
const element = useCurrentElement<HTMLElement>();
const resolvedColor = shallowRef<string>();
const cssColor = computed(() => {
    const color = typeof props.color === 'string' ? props.color.trim() : undefined;

    return color && (color.startsWith('var(') || color === 'currentColor') ? color : undefined;
});

function resolveColor() {
    if (!cssColor.value || !element.value) {
        return;
    }

    const rgb = toRgb(getComputedStyle(element.value).backgroundColor);
    resolvedColor.value = (rgb?.alpha ?? 1) < 1 ? formatHex8(rgb) : formatHex(rgb);
}

onMounted(resolveColor);
onUpdated(resolveColor);
useMutationObserver(
    () => (cssColor.value ? element.value?.ownerDocument.documentElement : null),
    resolveColor,
    { attributeFilter: ['class', 'style'] },
);
</script>

<template>
    <ColorSwatch
        v-slot="slotProps"
        v-bind="delegatedProps"
        :class="
            cn(
                'inline-flex size-6 shrink-0 items-center justify-center rounded-sm',
                'bg-(--reka-color-swatch-color)',
                props.class,
            )
        "
        :color="cssColor ? resolvedColor : color"
        data-slot="color-swatch"
        :style="{ backgroundColor: cssColor }"
    >
        <slot v-bind="slotProps" />
    </ColorSwatch>
</template>
