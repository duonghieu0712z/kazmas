<script setup lang="ts">
import type { HTMLAttributes } from 'vue';

import { cn } from '@/lib/utils';

const props = defineProps<{
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <div
        :class="
            cn(
                'col-start-2 text-sm [&_p]:leading-relaxed',
                'text-popup-muted-foreground',
                props.class,
            )
        "
        data-slot="alert-description"
    >
        <slot />
    </div>
</template>
