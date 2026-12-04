<script setup lang="ts">
import type { Content } from '@tiptap/vue-3';

import { createEditorOptions } from '@/components/tiptap/editor';
import { DEFAULT_EDITOR_ZOOM } from '@/components/tiptap/zoom';
import { dismissErrorToast, showErrorToast } from '@/components/ui/toast';
import { commands } from '@/generated/bindings';
import { createDocumentSaveQueue } from '@/lib/document-saves';
import { useNodeStore } from '@/stores/nodes';
import { useWorldStore } from '@/stores/world';

import EditorToolbar from './EditorToolbar.vue';
import { createEditorExtensions } from './options';

const props = withDefaults(
    defineProps<{ nodeId?: string; active?: boolean; readOnly?: boolean }>(),
    { active: true },
);

const emits = defineEmits<{
    'error:save': [];
}>();

const world = useWorldStore();
const nodes = useNodeStore();

const openedNodeId = computed(() => props.nodeId ?? nodes.openedNodeId);

const saveError = shallowRef<string>();
const errorToastId = useId();
const document = shallowRef<{ nodeId: string; content: Content }>();
const zoom = ref(DEFAULT_EDITOR_ZOOM);
const editorLayout = useTemplateRef<HTMLElement>('editorLayout');

const emptyDocument: Content = { type: 'doc' };

const saves = createDocumentSaveQueue(commands.updateDocument, reportSaveError);

watch(saveError, (message) => {
    if (message) {
        showErrorToast(errorToastId, 'Document error', message);
    } else {
        dismissErrorToast(errorToastId);
    }
});

onUnmounted(() => dismissErrorToast(errorToastId));

function reportSaveError(error: Error) {
    saveError.value = error.message;
    if (!props.active) {
        emits('error:save');
    }
}

async function flushDocumentSave() {
    try {
        await saves.flush();
        saveError.value = undefined;
    } catch (error) {
        reportSaveError(error instanceof Error ? error : new Error(String(error)));
    }
}

async function prepareClose() {
    try {
        await saves.flush();
        saveError.value = undefined;
        return true;
    } catch (error) {
        reportSaveError(error instanceof Error ? error : new Error(String(error)));
        return false;
    }
}

defineExpose({ prepareClose, hasSaveError: computed(() => !!saveError.value) });

watch(
    () => props.active,
    (active) => {
        if (!active) {
            return flushDocumentSave();
        }
    },
);

const options = computed(() =>
    createEditorOptions({
        content: document.value?.content,
        editable: !props.readOnly,
        autofocus: props.active ? 'end' : false,
        extensions: createEditorExtensions(),
        onUpdate: ({ editor }) => {
            const nodeId = document.value?.nodeId;
            if (nodeId && !props.readOnly) {
                saveError.value = undefined;
                world.markDirty();
                saves.schedule(nodeId, JSON.stringify(editor.getJSON()));
            }
        },
        onDestroy: flushDocumentSave,
    }),
);

watch(
    openedNodeId,
    async (nodeId) => {
        const save = flushDocumentSave();
        document.value = undefined;
        await save;
        if (!nodeId) {
            return;
        }

        try {
            const result = await commands.getDocument(nodeId);
            if (result.status === 'error') {
                throw new Error('Document could not be loaded.');
            }
            if (openedNodeId.value === nodeId && result.status === 'ok') {
                document.value = {
                    nodeId,
                    content: result.data ? JSON.parse(result.data) : emptyDocument,
                };
            }
        } catch {
            if (openedNodeId.value === nodeId) {
                saveError.value = 'Document could not be loaded.';
            }
        }
    },
    { immediate: true },
);

onBeforeUnmount(async () => {
    try {
        await saves.dispose();
    } catch (error) {
        reportSaveError(error instanceof Error ? error : new Error(String(error)));
    }
});

function getFitZoom() {
    const layout = editorLayout.value;
    const viewport = layout?.closest<HTMLElement>('[data-slot="scroll-area-viewport"]');
    const page = layout?.querySelector<HTMLElement>(':scope > [data-slot="editor-content"]');
    if (!layout || !viewport?.clientWidth || !page?.offsetWidth) {
        return;
    }

    const { paddingLeft, paddingRight } = getComputedStyle(layout);
    const horizontalPadding = Number.parseFloat(paddingLeft) + Number.parseFloat(paddingRight);
    const availableWidth = viewport.clientWidth - horizontalPadding;
    return Math.floor((availableWidth / page.offsetWidth) * DEFAULT_EDITOR_ZOOM);
}
</script>

<template>
    <div class="relative flex h-full min-w-0 flex-col overflow-hidden">
        <EditorProvider
            v-if="document"
            :key="document.nodeId"
            :options="options"
            :read-only="readOnly"
        >
            <EditorToolbar :active="active" :read-only="readOnly">
                <template v-if="active" #end>
                    <ButtonGroupSeparator class="my-1" />
                    <ZoomControls
                        v-model="zoom"
                        class="text-editor-toolbar-foreground"
                        :get-fit-zoom="getFitZoom"
                    />
                </template>
            </EditorToolbar>

            <ScrollArea class="min-h-0 min-w-0 flex-1 overflow-hidden" orientation="both">
                <div
                    ref="editorLayout"
                    class="flex min-h-full w-full min-w-max items-stretch justify-center p-2"
                >
                    <EditorContent
                        class="w-3xl shrink-0 cursor-text self-stretch border border-editor-border"
                        :style="{ zoom: zoom / 100 }"
                    />
                </div>
            </ScrollArea>

            <Teleport v-if="active" defer to="#app-status-bar">
                <div class="flex items-center gap-2">
                    <CharacterCountIndicator />
                    <ZoomSliderControls v-model="zoom" :get-fit-zoom="getFitZoom" side="top" />
                </div>
            </Teleport>
        </EditorProvider>
    </div>
</template>
