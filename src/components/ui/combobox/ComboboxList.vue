<script setup lang="ts">
import type { ComboboxContentEmits, ComboboxContentProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';

import { reactiveOmit } from '@vueuse/core';
import { ComboboxContent, ComboboxPortal, useForwardPropsEmits } from 'reka-ui';

import { cn } from '@/lib/utils';

defineOptions({
    inheritAttrs: false,
});

const props = withDefaults(
    defineProps<
        ComboboxContentProps & {
            class?: HTMLAttributes['class'];
            portal?: boolean;
        }
    >(),
    {
        position: 'popper',
        portal: true,
        align: 'center',
        sideOffset: 4,
    },
);
const emits = defineEmits<ComboboxContentEmits>();

const delegatedProps = reactiveOmit(props, 'class', 'portal');

const forwarded = useForwardPropsEmits(delegatedProps, emits);
</script>

<template>
    <ComboboxPortal :disabled="!portal">
        <ComboboxContent
            v-bind="{ ...$attrs, ...forwarded }"
            :class="
                cn(
                    'origin-(--reka-combobox-content-transform-origin)',
                    'z-50 w-50 overflow-hidden rounded-md border shadow-xs outline-none',
                    'border-popup-border bg-popup-background text-popup-foreground',
                    'data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2',
                    'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95',
                    'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
                    props.class,
                )
            "
            data-slot="combobox-list"
        >
            <slot />
        </ComboboxContent>
    </ComboboxPortal>
</template>
