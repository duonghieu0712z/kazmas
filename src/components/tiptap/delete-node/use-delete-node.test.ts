import StarterKit from '@tiptap/starter-kit';
import { Editor } from '@tiptap/vue-3';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent } from 'vue';

import { useDeleteNode } from './use-delete-node';

describe('delete node', () => {
    const editors: Editor[] = [];

    const setup = (content: string, editable = true) => {
        const editor = new Editor({ extensions: [StarterKit], content, editable });
        editors.push(editor);

        const control = mount(
            defineComponent({
                setup: () => useDeleteNode({ editor }),
                render: () => null,
            }),
        ).vm;

        return { editor, control };
    };

    afterEach(() => {
        for (const editor of editors.splice(0)) {
            editor.destroy();
        }
    });

    it('removes only the current node and leaves a cursor in the next paragraph', () => {
        const html = '<p>Before</p><p>Target</p><p>After</p>';
        const { editor, control } = setup(html);
        editor.commands.setTextSelection(11);

        expect(control.canExecute).toBe(true);
        expect(control.handleDeleteNode()).toBe(true);
        expect(editor.getHTML()).toBe('<p>Before</p><p>After</p>');
        expect(editor.state.selection.empty).toBe(true);
        expect(editor.state.selection.$from.parent.textContent).toBe('After');
        expect(editor.commands.undo()).toBe(true);
        expect(editor.getHTML()).toBe(html);
    });

    it('replaces a selected only node with a valid empty paragraph', () => {
        const { editor, control } = setup('<h2>Chapter</h2>');
        editor.commands.setNodeSelection(0);

        expect(control.handleDeleteNode()).toBe(true);
        expect(editor.getHTML()).toBe('<p></p>');
        expect(editor.state.selection.from).toBe(1);
        expect(() => editor.state.doc.check()).not.toThrow();
    });

    it('leaves a read-only document intact', () => {
        const { editor, control } = setup('<p>Keep</p>', false);

        expect(control.canExecute).toBe(false);
        expect(control.handleDeleteNode()).toBe(false);
        expect(editor.getHTML()).toBe('<p>Keep</p>');
    });
});
