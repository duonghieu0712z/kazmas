<script setup lang="ts">
import type { SliderRootEmits, SliderRootProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';

import { reactiveOmit } from '@vueuse/core';
import { SliderRange, SliderRoot, SliderThumb, SliderTrack, useForwardPropsEmits } from 'reka-ui';

import { cn } from '@/lib/utils';

const props = defineProps<
    SliderRootProps & {
        class?: HTMLAttributes['class'];
        formatValue?: (value: number) => string;
        thumbLabel?: string;
        variant?: 'default' | 'marked';
    }
>();
const emits = defineEmits<SliderRootEmits>();

const delegatedProps = reactiveOmit(props, 'class', 'formatValue', 'thumbLabel', 'variant');
const forwarded = useForwardPropsEmits(delegatedProps, emits);
</script>

<template>
    <SliderRoot
        v-slot="{ modelValue }"
        :class="
            cn(
                'relative flex w-full touch-none items-center select-none',
                'data-disabled:cursor-default data-disabled:opacity-50',
                variant === 'marked' && 'cursor-pointer',
                'data-[orientation=vertical]:h-full data-[orientation=vertical]:min-h-44 data-[orientation=vertical]:w-auto data-[orientation=vertical]:flex-col',
                props.class,
            )
        "
        data-slot="slider"
        v-bind="forwarded"
    >
        <SliderTrack
            :class="[
                'relative grow rounded-full bg-slider-track',
                'data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full',
                variant === 'marked'
                    ? [
                          'data-[orientation=horizontal]:h-0.5 data-[orientation=vertical]:w-0.5',
                          'after:pointer-events-none after:absolute after:top-1/2 after:left-1/2 after:-translate-1/2 after:rounded-full after:bg-slider-range',
                          'data-[orientation=horizontal]:after:h-2 data-[orientation=horizontal]:after:w-px',
                          'data-[orientation=vertical]:after:h-px data-[orientation=vertical]:after:w-2',
                      ]
                    : 'overflow-hidden data-[orientation=horizontal]:h-1.5 data-[orientation=vertical]:w-1.5',
            ]"
            data-slot="slider-track"
        >
            <SliderRange
                v-if="variant !== 'marked'"
                class="absolute bg-slider-range data-[orientation=horizontal]:h-full data-[orientation=vertical]:w-full"
                data-slot="slider-range"
            />
        </SliderTrack>

        <SliderThumb
            v-for="(value, index) in modelValue"
            :key="index"
            :aria-label="thumbLabel"
            :aria-valuetext="formatValue?.(value)"
            :class="[
                'block shrink-0 border transition-shadow',
                variant === 'marked'
                    ? [
                          'data-[orientation=horizontal]:h-3.5 data-[orientation=horizontal]:w-1.5',
                          'data-[orientation=vertical]:h-1.5 data-[orientation=vertical]:w-3.5',
                          'cursor-grab rounded-xs border-2 active:cursor-grabbing',
                      ]
                    : 'size-4 rounded-full shadow-sm',
                'border-slider-thumb-border bg-slider-thumb ring-focus-ring/50',
                'hover:ring-2',
                'focus-visible:ring-2 focus-visible:outline-hidden',
                'data-disabled:pointer-events-none',
            ]"
            data-slot="slider-thumb"
        />
    </SliderRoot>
</template>
