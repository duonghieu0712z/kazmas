import type { Editor } from '@tiptap/vue-3';
import type { MaybeRefOrGetter } from 'vue';

import { Trash2Icon } from '@lucide/vue';
import { computed, toValue } from 'vue';

import { useTiptapEditor } from '@/components/tiptap/editor';
import { createDeleteTransaction, getNodeSelection } from '@/lib/tiptap';

export interface UseDeleteNodeConfig {
    editor?: MaybeRefOrGetter<Editor | undefined>;
    hideWhenUnavailable?: MaybeRefOrGetter<boolean | undefined>;
    onExecuted?: () => void;
}

const DELETE_NODE_LABEL = 'Delete node';

function getDeletion(editor: Editor) {
    const state = editor.state;
    const selection = getNodeSelection(state.selection);
    if (!selection) {
        return;
    }

    const transaction = createDeleteTransaction(state, selection);
    if (transaction && !transaction.doc.eq(state.doc)) {
        return transaction;
    }
}

export function useDeleteNode(config: UseDeleteNodeConfig) {
    const { editor, isEditable } = useTiptapEditor(config.editor);

    const canExecute = computed(() => {
        const current = editor.value;
        return Boolean(current && !current.isDestroyed && isEditable.value && getDeletion(current));
    });

    const isVisible = computed(
        () =>
            !!editor.value &&
            !editor.value.isDestroyed &&
            (!toValue(config.hideWhenUnavailable) || canExecute.value),
    );

    const handleDeleteNode = () => {
        const current = editor.value;
        if (!current?.isEditable || current.isDestroyed || current.view.composing) {
            return false;
        }

        const transaction = getDeletion(current);
        if (!transaction) {
            return false;
        }

        current.view.dispatch(transaction);
        if (current.state.doc === transaction.before) {
            return false;
        }

        current.commands.focus();
        config.onExecuted?.();

        return true;
    };

    return { isVisible, canExecute, label: DELETE_NODE_LABEL, icon: Trash2Icon, handleDeleteNode };
}
