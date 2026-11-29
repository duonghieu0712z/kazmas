<script setup lang="ts">
import type { ZoomProps } from '.';

import { reactiveOmit } from '@vueuse/core';
import { computed, ref } from 'vue';

import { ButtonGroup } from '@/components/ui/button-group';
import { Slider } from '@/components/ui/slider';

import { DEFAULT_EDITOR_ZOOM, EDITOR_ZOOM_RANGE_FACTOR, formatZoom, useZoom } from './use-zoom';
import ZoomButton from './ZoomButton.vue';
import ZoomInput from './ZoomInput.vue';

const SLIDER_MIDPOINT = 50;
const LOG_ZOOM_RANGE_FACTOR = Math.log(EDITOR_ZOOM_RANGE_FACTOR);

const props = withDefaults(defineProps<ZoomProps>(), {
    spacing: 'spaced',
    showTooltip: true,
});

const level = defineModel<number>({ required: true });
const open = ref(false);
const groupProps = reactiveOmit(props, 'editor', 'getFitZoom', 'showTooltip', 'side');

const { isAvailable, setZoom, focusEditor } = useZoom(level, () => props.editor);
const sliderValue = computed(() => [
    SLIDER_MIDPOINT * (1 + Math.log(level.value / DEFAULT_EDITOR_ZOOM) / LOG_ZOOM_RANGE_FACTOR),
]);

function zoomFromSliderPosition(position: number) {
    return DEFAULT_EDITOR_ZOOM * EDITOR_ZOOM_RANGE_FACTOR ** (position / SLIDER_MIDPOINT - 1);
}

function updateSliderValue(values: number[] | undefined) {
    const position = values?.[0];
    if (position !== undefined) {
        setZoom(zoomFromSliderPosition(position));
    }
}

function formatSliderValue(position: number) {
    return formatZoom(zoomFromSliderPosition(position));
}

async function finishSlide() {
    open.value = false;
    await focusEditor();
}
</script>

<template>
    <ButtonGroup aria-label="Editor zoom" v-bind="groupProps">
        <ZoomButton
            v-model="level"
            compact
            direction="out"
            :editor="editor"
            :show-tooltip="showTooltip"
            @applied="open = false"
        />

        <Slider
            class="h-5 w-20"
            :disabled="!isAvailable"
            :format-value="formatSliderValue"
            :model-value="sliderValue"
            thumb-label="Zoom level"
            variant="marked"
            @pointerup="finishSlide"
            @update:model-value="updateSliderValue"
        />

        <ZoomButton
            v-model="level"
            compact
            direction="in"
            :editor="editor"
            :show-tooltip="showTooltip"
            @applied="open = false"
        />

        <ZoomInput
            v-model="level"
            v-model:open="open"
            compact
            :editor="editor"
            :get-fit-zoom="getFitZoom"
            :show-tooltip="showTooltip"
            :side="side"
        />
    </ButtonGroup>
</template>
