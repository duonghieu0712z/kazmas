<script setup lang="ts">
import { useSystemFonts } from '@/composables/use-system-fonts';

const props = defineProps<{
    active: boolean;
    readOnly?: boolean;
}>();

const clipboardActions = ['copy', 'cut', 'paste'] as const;
const marks = ['bold', 'italic', 'underline', 'strike'] as const;
const codeAndScriptMarks = ['code', 'subscript', 'superscript'] as const;
const colorTypes = ['color', 'backgroundColor', 'highlight'] as const;

const findAndReplaceOpen = ref(false);
const clipboardError = ref('');

const availableClipboardActions = computed(() =>
    props.readOnly ? (['copy'] as const) : clipboardActions,
);

const { fonts, isLoading: fontsLoading, error: fontsError, loadFonts } = useSystemFonts();

watch(
    () => props.readOnly,
    (readOnly) => {
        if (readOnly) {
            findAndReplaceOpen.value = false;
        }
    },
);

async function handleFontMenuOpen(open: boolean) {
    if (open) {
        await loadFonts();
    }
}
</script>

<template>
    <Toolbar overflow="navigation">
        <ButtonGroup v-if="!readOnly" spacing="spaced">
            <UndoRedoButton action="undo" />
            <UndoRedoButton action="redo" />
        </ButtonGroup>

        <ButtonGroupSeparator v-if="!readOnly" class="my-1" />

        <ButtonGroup spacing="spaced">
            <ClipboardButton
                v-for="action in availableClipboardActions"
                :key="action"
                :action="action"
                :disabled="!active"
                @error="clipboardError = $event"
                @update:executed="clipboardError = ''"
            />
            <DeleteNodeButton v-if="!readOnly" />
        </ButtonGroup>

        <template v-if="!readOnly">
            <ButtonGroupSeparator class="my-1" />

            <ButtonGroup spacing="spaced">
                <HeadingDropdown />
                <FontFamilyCombobox
                    :error="!!fontsError"
                    :fonts="fonts"
                    :loading="fontsLoading"
                    @retry="loadFonts"
                    @update:open="handleFontMenuOpen"
                />
            </ButtonGroup>

            <ButtonGroupSeparator class="my-1" />

            <ButtonGroup spacing="spaced">
                <MarkButton v-for="mark in marks" :key="mark" :type="mark" />
                <MarkButton v-for="mark in codeAndScriptMarks" :key="mark" :type="mark" />
                <TextColorPopover v-for="type in colorTypes" :key="type" :type="type" />
                <ResetAllFormattingButton />
            </ButtonGroup>

            <ButtonGroupSeparator class="my-1" />

            <ButtonGroup spacing="spaced">
                <TextAlignPopover />
                <LineHeightPopover />
                <ListDropdown />
                <BlockquoteButton />
            </ButtonGroup>

            <ButtonGroupSeparator class="my-1" />

            <ButtonGroup spacing="spaced">
                <LinkPopover />
                <RubyTextPopover />
                <CodeBlockButton />
                <HorizontalRuleButton />
            </ButtonGroup>

            <ButtonGroupSeparator class="my-1" />

            <ButtonGroup spacing="spaced">
                <FindAndReplaceButton v-model:open="findAndReplaceOpen" />
                <InvisibleCharactersButton />
                <EditableButton />
            </ButtonGroup>
        </template>

        <slot name="end" />
    </Toolbar>

    <p v-if="clipboardError" class="px-2 py-1 text-sm text-destructive" role="alert">
        {{ clipboardError }}
    </p>

    <FindAndReplacePanel v-if="!readOnly" v-model:open="findAndReplaceOpen" />
</template>
