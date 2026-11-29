<script setup lang="ts">
import type { ZoomProps } from '.';

import { reactiveOmit } from '@vueuse/core';
import { ref } from 'vue';

import { ButtonGroup } from '@/components/ui/button-group';

import ZoomButton from './ZoomButton.vue';
import ZoomInput from './ZoomInput.vue';

const props = withDefaults(defineProps<ZoomProps>(), {
    spacing: 'spaced',
    showTooltip: true,
});

const level = defineModel<number>({ required: true });
const open = ref(false);
const groupProps = reactiveOmit(props, 'editor', 'getFitZoom', 'showTooltip', 'side');
</script>

<template>
    <ButtonGroup aria-label="Editor zoom" v-bind="groupProps">
        <ZoomButton
            v-model="level"
            direction="out"
            :editor="editor"
            :show-tooltip="showTooltip"
            @applied="open = false"
        />

        <ZoomInput
            v-model="level"
            v-model:open="open"
            :editor="editor"
            :get-fit-zoom="getFitZoom"
            :show-tooltip="showTooltip"
            :side="side"
        />

        <ZoomButton
            v-model="level"
            direction="in"
            :editor="editor"
            :show-tooltip="showTooltip"
            @applied="open = false"
        />
    </ButtonGroup>
</template>
