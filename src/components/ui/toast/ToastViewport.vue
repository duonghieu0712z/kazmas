<script lang="ts" setup>
import type { ToasterProps } from 'vue-sonner';

import {
    CircleAlertIcon,
    CircleCheckIcon,
    InfoIcon,
    Loader2Icon,
    TriangleAlertIcon,
    XIcon,
} from '@lucide/vue';
import { Toaster as ToastRoot } from 'vue-sonner';

import { cn } from '@/lib/utils';

const props = defineProps<ToasterProps>();
</script>

<template>
    <ToastRoot
        :class="
            cn(
                'toaster group',
                'z-50!',
                '[--normal-bg:var(--color-popup-background)]! [--normal-border:var(--color-popup-border)]! [--normal-text:var(--color-popup-foreground)]!',
                props.class,
            )
        "
        v-bind="props"
    >
        <template #success-icon>
            <CircleCheckIcon class="size-4" />
        </template>
        <template #info-icon>
            <InfoIcon class="size-4" />
        </template>
        <template #warning-icon>
            <TriangleAlertIcon class="size-4" />
        </template>
        <template #error-icon>
            <CircleAlertIcon class="size-4 text-destructive" />
        </template>
        <template #loading-icon>
            <div>
                <Loader2Icon class="size-4 animate-spin" />
            </div>
        </template>
        <template #close-icon>
            <XIcon class="size-3.5" />
        </template>
    </ToastRoot>
</template>
