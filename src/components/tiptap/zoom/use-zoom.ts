import type { Editor } from '@tiptap/vue-3';
import type { MaybeRefOrGetter, Ref } from 'vue';

import { computed, nextTick } from 'vue';

import { useTiptapEditor } from '@/components/tiptap/editor';

export const DEFAULT_EDITOR_ZOOM = 100;
export const EDITOR_ZOOM_RANGE_FACTOR = 5;

const MIN_EDITOR_ZOOM = DEFAULT_EDITOR_ZOOM / EDITOR_ZOOM_RANGE_FACTOR;
const MAX_EDITOR_ZOOM = DEFAULT_EDITOR_ZOOM * EDITOR_ZOOM_RANGE_FACTOR;
const ZOOM_PRESET_FACTORS = [EDITOR_ZOOM_RANGE_FACTOR, 4, 3, 2, 1.5, 1.25, 1.2, 1.1];

export const EDITOR_ZOOM_PRESETS = [
    ...ZOOM_PRESET_FACTORS.map((factor) => DEFAULT_EDITOR_ZOOM / factor),
    DEFAULT_EDITOR_ZOOM,
    ...ZOOM_PRESET_FACTORS.map((factor) => DEFAULT_EDITOR_ZOOM * factor).reverse(),
];

export function formatZoom(zoom: number) {
    return `${Math.round(zoom)}%`;
}

export function useZoom(level: Ref<number>, editorOverride?: MaybeRefOrGetter<Editor | undefined>) {
    const { editor } = useTiptapEditor(editorOverride);

    const isAvailable = computed(() => Boolean(editor.value && !editor.value.isDestroyed));
    const displayedLevel = computed(() => Math.round(level.value));
    const previousPreset = computed(() =>
        EDITOR_ZOOM_PRESETS.filter((preset) => Math.round(preset) < displayedLevel.value).at(-1),
    );
    const nextPreset = computed(() =>
        EDITOR_ZOOM_PRESETS.find((preset) => Math.round(preset) > displayedLevel.value),
    );

    const setZoom = (zoom: number) => {
        if (!Number.isFinite(zoom) || !isAvailable.value) {
            return;
        }

        level.value = Math.min(MAX_EDITOR_ZOOM, Math.max(MIN_EDITOR_ZOOM, zoom));
    };

    const focusEditor = async () => {
        const current = editor.value;
        await nextTick();

        if (current && current === editor.value && !current.isDestroyed) {
            current.commands.focus(null, { scrollIntoView: false });
        }
    };

    return {
        isAvailable,
        previousPreset,
        nextPreset,
        setZoom,
        focusEditor,
    };
}
