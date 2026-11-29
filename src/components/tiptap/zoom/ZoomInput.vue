<script setup lang="ts">
import type { TiptapEditorProps } from '@/components/tiptap/editor';
import type { PopoverContentProps } from 'reka-ui';

import { MaximizeIcon } from '@lucide/vue';
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue';

import { TooltipWrapper } from '@/components/tiptap/tooltip';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Toggle } from '@/components/ui/toggle';

import { EDITOR_ZOOM_PRESETS, formatZoom, useZoom } from './use-zoom';

const props = defineProps<
    TiptapEditorProps & {
        compact?: boolean;
        getFitZoom?: () => number | undefined;
        showTooltip?: boolean;
        side?: PopoverContentProps['side'];
    }
>();

const level = defineModel<number>({ required: true });
const open = defineModel<boolean>('open', { required: true });
const isEditing = ref(false);
const showKeyboardFocus = ref(false);
const input = useTemplateRef<InstanceType<typeof Input>>('zoomInput');
const options = useTemplateRef<HTMLElement>('zoomOptions');
const optionsId = useId();
let restoringFocus = false;

const inputElement = computed(() => {
    const element = input.value?.$el;
    return element instanceof HTMLInputElement ? element : undefined;
});

const { isAvailable, setZoom, focusEditor } = useZoom(level, () => props.editor);
const inputValue = ref<string | number>(formatZoom(level.value));

watch(level, resetInput);
watch(open, (value) => {
    if (!value) {
        isEditing.value = false;
    }
});

watch(isAvailable, (available) => {
    if (!available) {
        open.value = false;
        isEditing.value = false;
    }
});

function closeMenu() {
    open.value = false;
    isEditing.value = false;
}

function resetInput() {
    inputValue.value = formatZoom(level.value);
}

function commitInput() {
    const input = String(inputValue.value).trim();
    if (input === formatZoom(level.value)) {
        return;
    }

    const value = input.replace(/\s*%$/, '').replace(',', '.');
    const zoom = Number(value);

    if (/^[+-]?\d+(?:\.\d+)?$/.test(value) && Number.isFinite(zoom)) {
        setZoom(Math.round(zoom));
    }

    resetInput();
}

async function closeAndFocusEditor() {
    closeMenu();
    await focusEditor();
}

async function applyZoom(zoom?: number) {
    if (zoom !== undefined) {
        setZoom(zoom);
        await closeAndFocusEditor();
    }
}

async function fitToPage() {
    await applyZoom(props.getFitZoom?.());
}

function handleOpenChange(value: boolean) {
    if (value) {
        resetInput();
    } else {
        commitInput();
        isEditing.value = false;
    }

    open.value = value;
}

async function commitAndClose(event: KeyboardEvent) {
    if (event.isComposing) {
        return;
    }

    event.preventDefault();
    commitInput();
    await closeAndFocusEditor();
}

function handleInputBlur(event: FocusEvent) {
    isEditing.value = false;
    showKeyboardFocus.value = false;
    if (!(event.relatedTarget instanceof Node && options.value?.contains(event.relatedTarget))) {
        commitInput();
    }
}

function handleInputFocus() {
    if (!restoringFocus) {
        isEditing.value = true;
        inputElement.value?.select();
    }
}

function handleInputMouseDown(event: MouseEvent) {
    const element = inputElement.value;
    if (!element || event.button !== 0 || (isEditing.value && open.value)) {
        return;
    }

    event.preventDefault();
    element.focus();
    element.select();
}

function handleInputClick() {
    if (!isEditing.value) {
        inputElement.value?.focus();
        inputElement.value?.select();
        isEditing.value = true;
    }

    open.value = true;
}

function selectForInput() {
    if (!isEditing.value) {
        inputElement.value?.select();
    }
}

function handleInputKeydown(event: KeyboardEvent) {
    if (event.key.length === 1 && !event.altKey && !event.ctrlKey && !event.metaKey) {
        selectForInput();
    }
}

async function focusOptions() {
    open.value = true;
    await nextTick();
    options.value?.querySelector<HTMLButtonElement>('button')?.focus();
}

async function cancelInput() {
    const focusedElement = document.activeElement;
    const restoreInputFocus =
        focusedElement === inputElement.value || options.value?.contains(focusedElement);

    resetInput();
    closeMenu();
    if (!restoreInputFocus) {
        return;
    }

    showKeyboardFocus.value = true;
    await nextTick();

    const element = inputElement.value;
    if (element) {
        restoringFocus = true;
        element.focus();
        restoringFocus = false;

        const end = element.value.length;
        element.setSelectionRange(end, end);
    }
}
</script>

<template>
    <Popover :open="open" @update:open="handleOpenChange">
        <PopoverTrigger as="div">
            <Input
                ref="zoomInput"
                v-model="inputValue"
                :aria-controls="open ? optionsId : undefined"
                :aria-expanded="open"
                aria-haspopup="dialog"
                aria-label="Zoom percentage"
                :class="[
                    'w-14 px-1 text-center tabular-nums shadow-none',
                    compact && 'h-5 text-xs md:text-xs',
                    !isEditing &&
                        'border-transparent caret-transparent focus-visible:border-transparent',
                    !isEditing && !showKeyboardFocus && 'focus-visible:ring-0',
                ]"
                :disabled="!isAvailable"
                inputmode="decimal"
                role="combobox"
                type="text"
                @blur="handleInputBlur"
                @click.stop="handleInputClick"
                @focus="handleInputFocus"
                @input="isEditing = true"
                @keydown="handleInputKeydown"
                @keydown.down.prevent="focusOptions"
                @keydown.enter="commitAndClose"
                @keydown.esc.prevent="cancelInput"
                @mousedown="handleInputMouseDown"
                @paste="selectForInput"
            />
        </PopoverTrigger>

        <PopoverContent
            :id="optionsId"
            align="center"
            class="w-16 p-0"
            :side="side"
            @close-auto-focus.prevent
            @escape-key-down.prevent="cancelInput"
            @open-auto-focus.prevent
        >
            <ScrollArea class="h-64 max-h-(--reka-popover-content-available-height) px-1.5 py-1">
                <div ref="zoomOptions" class="flex flex-col gap-1">
                    <template v-if="getFitZoom">
                        <TooltipWrapper class="w-full" :show-tooltip="showTooltip" side="left">
                            <Button
                                aria-label="Fit to page"
                                class="w-full"
                                type="button"
                                variant="ghost"
                                @click="fitToPage"
                                @mousedown.prevent
                            >
                                <MaximizeIcon />
                            </Button>

                            <template #tooltip> Fit to page </template>
                        </TooltipWrapper>

                        <Separator />
                    </template>

                    <ButtonGroup
                        aria-label="Zoom presets"
                        class="w-full"
                        orientation="vertical"
                        spacing="spaced"
                    >
                        <Toggle
                            v-for="preset in EDITOR_ZOOM_PRESETS"
                            :key="preset"
                            class="tabular-nums"
                            :model-value="level === preset"
                            @click="applyZoom(preset)"
                            @mousedown.prevent
                        >
                            {{ formatZoom(preset) }}
                        </Toggle>
                    </ButtonGroup>
                </div>
            </ScrollArea>
        </PopoverContent>
    </Popover>
</template>
