<script setup lang="ts">
import { useEventListener } from '@vueuse/core';

import { ToastViewport } from '@/components/ui/toast';
import { AppShell } from '@/layouts/app-shell';
import { cn } from '@/lib/utils';
import { executeMenuCommand } from '@/menus';
import { ContextMenuProvider } from '@/providers/context-menu';
import { DialogProvider } from '@/providers/dialog';
import { ThemeProvider } from '@/providers/theme';
import { isMac } from '@/utils/platform';

import 'vue-sonner/style.css';

const toastOffset = { bottom: '2.5rem', right: '1rem' };

if (!isMac()) {
    useEventListener(
        window,
        'keydown',
        async (event) => {
            if (
                event.ctrlKey &&
                !event.metaKey &&
                !event.altKey &&
                !event.shiftKey &&
                event.key.toLowerCase() === 'r'
            ) {
                event.preventDefault();
                await executeMenuCommand('reload-window');
            }
        },
        { capture: true },
    );
}
</script>

<template>
    <ThemeProvider v-slot="{ theme }">
        <AppShell />

        <ContextMenuProvider />
        <DialogProvider />

        <ToastViewport
            class="flex flex-col-reverse gap-(--gap)"
            close-button
            expand
            :mobile-offset="toastOffset"
            :offset="toastOffset"
            position="bottom-right"
            :theme="theme === 'auto' ? 'system' : theme"
            :toast-options="{
                classes: {
                    toast: cn(
                        'relative! [--offset:0px]! data-[visible=false]:hidden!',
                        'items-start! gap-2.5! rounded-(--radius)! px-3! py-2.5! has-data-close-button:pr-10!',
                    ),
                    icon: 'mt-0.5',
                    description: 'text-popup-muted-foreground!',
                    closeButton: cn(
                        'top-2! right-2! bottom-auto! left-auto! size-6! transform-none! rounded-sm!',
                        'border-0! bg-transparent! text-popup-muted-foreground!',
                        'hover:bg-hover! hover:text-popup-foreground!',
                    ),
                },
            }"
        />
    </ThemeProvider>
</template>
