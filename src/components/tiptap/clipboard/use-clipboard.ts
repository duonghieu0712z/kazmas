import type { EditorClipboardContent } from '@/generated/bindings';
import type { EditorState } from '@tiptap/pm/state';
import type { Editor } from '@tiptap/vue-3';
import type { MaybeRefOrGetter } from 'vue';

import { ClipboardPasteIcon, CopyIcon, ScissorsIcon } from '@lucide/vue';
import { isTauri } from '@tauri-apps/api/core';
import { closeHistory } from '@tiptap/pm/history';
import {
    AddMarkStep,
    AddNodeMarkStep,
    RemoveMarkStep,
    RemoveNodeMarkStep,
} from '@tiptap/pm/transform';
import { computed, onScopeDispose, shallowReactive, toValue } from 'vue';

import { useTiptapEditor } from '@/components/tiptap/editor';
import { createDeleteTransaction, getNodeSelection } from '@/lib/tiptap';

import { readClipboard, writeClipboard } from './clipboard-access';

const clipboardActions = {
    copy: { label: 'Copy', icon: CopyIcon },
    cut: { label: 'Cut', icon: ScissorsIcon },
    paste: { label: 'Paste', icon: ClipboardPasteIcon },
    pastePlain: { label: 'Paste Without Formatting', icon: ClipboardPasteIcon },
};

export type ClipboardAction = keyof typeof clipboardActions;

export interface UseClipboardConfig {
    editor?: MaybeRefOrGetter<Editor | undefined>;
    action: MaybeRefOrGetter<ClipboardAction>;
    disabled?: MaybeRefOrGetter<boolean | undefined>;
    hideWhenUnavailable?: MaybeRefOrGetter<boolean | undefined>;
    onExecuted?: () => void;
}

const pendingEditors = shallowReactive(new WeakSet<Editor>());

function isPaste(action: ClipboardAction) {
    return action === 'paste' || action === 'pastePlain';
}

function createCutTransaction(state: EditorState) {
    const nodeSelection = getNodeSelection(state.selection);

    const transaction = nodeSelection
        ? createDeleteTransaction(state, nodeSelection)
        : closeHistory(state.tr.deleteSelection()).scrollIntoView();

    if (transaction?.docChanged && !transaction.doc.eq(state.doc)) {
        return transaction;
    }
}

function tryPaste(editor: Editor, { html, text }: EditorClipboardContent, plain = false) {
    const view = editor.view;
    const inCodeBlock = view.state.selection.$from.parent.type.spec.code;
    const shouldPasteHtml = Boolean(html && (!inCodeBlock || !text));
    const data = new DataTransfer();

    if (html) {
        data.setData('text/html', html);
    }

    data.setData('text/plain', text);

    const event = new ClipboardEvent('paste', { clipboardData: data, cancelable: true });
    let failed = false;
    const transaction = editor.captureTransaction(() => {
        const handlePaste = view.props.handlePaste;

        try {
            if (plain) {
                view.setProps({
                    handlePaste: (pasteView, _event, slice) => {
                        pasteView.dispatch(
                            pasteView.state.tr
                                .replaceSelection(slice)
                                .scrollIntoView()
                                .setMeta('paste', true)
                                .setMeta('uiEvent', 'paste'),
                        );
                        return true;
                    },
                });
            }

            if (shouldPasteHtml) {
                view.pasteHTML(html, event);
            } else {
                view.pasteText(text, event);
            }
        } catch {
            failed = true;
        } finally {
            if (plain) {
                view.setProps({ handlePaste });
            }
        }
    });

    if (failed || !transaction?.docChanged) {
        return false;
    }

    const insertedContent = transaction.mapping.maps.some((map) => {
        let inserted = false;
        map.forEach((_oldStart, _oldEnd, newStart, newEnd) => {
            inserted ||= newEnd > newStart;
        });

        return inserted;
    });

    const changedMarks =
        !plain &&
        transaction.steps.every(
            (step) =>
                step instanceof AddMarkStep ||
                step instanceof RemoveMarkStep ||
                step instanceof AddNodeMarkStep ||
                step instanceof RemoveNodeMarkStep,
        ) &&
        !transaction.doc.eq(transaction.before);

    if (!insertedContent && !changedMarks) {
        return false;
    }

    view.dispatch(closeHistory(transaction));
    return editor.state.doc !== transaction.before;
}

function paste(editor: Editor, content: EditorClipboardContent, plain: boolean) {
    if (plain) {
        return Boolean(content.text) && tryPaste(editor, { html: '', text: content.text }, true);
    }

    if (!content.html && !content.text) {
        return false;
    }

    if (tryPaste(editor, content)) {
        return true;
    }

    return (
        Boolean(content.html && content.text) && tryPaste(editor, { html: '', text: content.text })
    );
}

export function useClipboard(config: UseClipboardConfig) {
    const { editor, isEditable } = useTiptapEditor(config.editor);

    const action = computed(() => toValue(config.action));
    const metadata = computed(() => clipboardActions[action.value]);
    const label = computed(() => metadata.value.label);
    const icon = computed(() => metadata.value.icon);

    const isPending = computed(() => Boolean(editor.value && pendingEditors.has(editor.value)));
    let disposed = false;

    onScopeDispose(() => {
        disposed = true;
    });

    const isAvailable = computed(() => {
        const current = editor.value;
        if (!current || current.isDestroyed || toValue(config.disabled) || !isTauri()) {
            return false;
        }

        if (isPaste(action.value)) {
            return isEditable.value;
        }

        const state = current.state;
        if (action.value === 'cut') {
            return isEditable.value && Boolean(createCutTransaction(state));
        }

        return !state.selection.empty || Boolean(getNodeSelection(state.selection));
    });

    const isVisible = computed(
        () =>
            !!editor.value &&
            !editor.value.isDestroyed &&
            (!toValue(config.hideWhenUnavailable) || isAvailable.value),
    );
    const canExecute = computed(() => isAvailable.value && !isPending.value);

    const execute = async () => {
        const current = editor.value;
        if (!current || !canExecute.value) {
            return false;
        }

        const operation = action.value;
        const isPasteOperation = isPaste(operation);
        const initialState = current.state;
        const { doc, selection } = initialState;
        const clipboardSelection = getNodeSelection(selection) ?? selection;

        if (!isPasteOperation && clipboardSelection.empty) {
            return false;
        }

        const focusedElement = current.view.root.activeElement;
        const mutatesDocument = operation !== 'copy';
        if (mutatesDocument && (!current.isEditable || current.view.composing)) {
            return false;
        }

        if (operation === 'cut' && !createCutTransaction(initialState)) {
            return false;
        }

        const isCurrent = () =>
            !disposed &&
            editor.value === current &&
            !current.isDestroyed &&
            !toValue(config.disabled);

        pendingEditors.add(current);

        try {
            let content: EditorClipboardContent | undefined;
            if (isPasteOperation) {
                content = await readClipboard();
            } else {
                const { dom, text } = current.view.serializeForClipboard(
                    clipboardSelection.content(),
                );
                await writeClipboard({ html: dom.innerHTML, text });
            }

            if (!isCurrent()) {
                return false;
            }

            if (!mutatesDocument) {
                return true;
            }

            const state = current.state;
            if (
                !current.isEditable ||
                current.view.composing ||
                state.doc !== doc ||
                !state.selection.eq(selection)
            ) {
                throw new Error(
                    'The editor selection changed. Try again with the current selection.',
                );
            }

            if (content) {
                if (!paste(current, content, operation === 'pastePlain')) {
                    throw new Error('The clipboard has no content this editor can paste here.');
                }
            } else {
                const transaction = createCutTransaction(state);

                if (transaction) {
                    current.view.dispatch(transaction);
                }

                if (current.state.doc.eq(doc)) {
                    throw new Error('The selection could not be removed.');
                }
            }

            if (current.view.root.activeElement === focusedElement) {
                current.commands.focus();
            }

            return true;
        } catch (error) {
            if (isCurrent()) {
                throw error;
            }

            return false;
        } finally {
            pendingEditors.delete(current);
        }
    };

    const handleAction = async () => {
        const success = await execute();
        if (success) {
            config.onExecuted?.();
        }

        return success;
    };

    return {
        isVisible,
        isAvailable,
        isPending,
        canExecute,
        label,
        icon,
        handleAction,
    };
}
