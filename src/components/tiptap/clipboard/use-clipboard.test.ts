import type { ClipboardAction } from './use-clipboard';
import type { EditorClipboardContent } from '@/generated/bindings';
import type * as TauriCore from '@tauri-apps/api/core';

import StarterKit from '@tiptap/starter-kit';
import { Editor } from '@tiptap/vue-3';
import { mount } from '@vue/test-utils';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, shallowRef } from 'vue';

import { deferred } from '../../../../tests/support/fixtures';
import { tauri } from '../../../../tests/unit/tauri';
import { useClipboard } from './use-clipboard';

vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
    ...(await importOriginal<typeof TauriCore>()),
    isTauri: () => true,
}));

class ClipboardData {
    private readonly data = new Map<string, string>();

    setData(type: string, value: string) {
        this.data.set(type, value);
    }

    getData(type: string) {
        return this.data.get(type) ?? '';
    }

    get types() {
        return [...this.data.keys()];
    }
}

class PasteEvent extends Event {
    readonly clipboardData: ClipboardData | null;

    constructor(type: string, init?: EventInit & { clipboardData?: ClipboardData }) {
        super(type, init);
        this.clipboardData = init?.clipboardData ?? null;
    }
}

describe('editor clipboard', () => {
    const editors: Editor[] = [];

    const createEditor = (content = '<p>Before</p><p><strong>Target</strong></p><p>After</p>') => {
        const editor = new Editor({ extensions: [StarterKit], content });
        editors.push(editor);
        return editor;
    };

    const mountClipboard = (
        editor: Editor | ReturnType<typeof shallowRef<Editor>>,
        action: ClipboardAction,
    ) =>
        mount(
            defineComponent({
                setup: () => useClipboard({ editor, action }),
                render: () => null,
            }),
        ).vm;

    beforeAll(() => {
        vi.stubGlobal('DataTransfer', ClipboardData);
        vi.stubGlobal('ClipboardEvent', PasteEvent);
    });

    afterAll(() => {
        vi.unstubAllGlobals();
    });

    beforeEach(() => {
        tauri.writeClipboard.mockResolvedValue({ status: 'ok', data: null });
    });

    afterEach(() => {
        for (const editor of editors.splice(0)) {
            editor.destroy();
        }
    });

    it('copies the selected text or the current node and keeps the Copy label', async () => {
        const editor = createEditor();
        const clipboard = mountClipboard(editor, 'copy');
        const initial = editor.getJSON();

        editor.commands.setTextSelection({ from: 10, to: 13 });
        expect(await clipboard.handleAction()).toBe(true);
        expect(tauri.writeClipboard).toHaveBeenLastCalledWith({
            html: expect.stringContaining('<strong>arg</strong>'),
            text: 'arg',
        });

        editor.commands.setTextSelection(11);
        expect(clipboard.label).toBe('Copy');
        expect(await clipboard.handleAction()).toBe(true);
        expect(tauri.writeClipboard).toHaveBeenLastCalledWith({
            html: expect.stringContaining('<strong>Target</strong>'),
            text: 'Target',
        });
        expect(editor.getJSON()).toEqual(initial);
    });

    it('cuts the current node only after writing and supports undo', async () => {
        const editor = createEditor();
        editor.commands.setTextSelection(11);
        const clipboard = mountClipboard(editor, 'cut');
        const write = deferred<{ status: 'ok'; data: null }>();

        tauri.writeClipboard.mockReturnValueOnce(write.promise);
        const pending = clipboard.handleAction();

        expect(clipboard.label).toBe('Cut');
        expect(editor.getText()).toContain('Target');
        expect(clipboard.isPending).toBe(true);
        write.resolve({ status: 'ok', data: null });

        expect(await pending).toBe(true);
        expect(editor.getHTML()).toBe('<p>Before</p><p>After</p>');
        expect(editor.commands.undo()).toBe(true);
        expect(editor.getHTML()).toBe('<p>Before</p><p><strong>Target</strong></p><p>After</p>');
    });

    it('preserves the document and selection when the clipboard write fails', async () => {
        const editor = createEditor();
        editor.commands.setTextSelection({ from: 10, to: 13 });
        const clipboard = mountClipboard(editor, 'cut');
        const { doc, selection } = editor.state;
        tauri.writeClipboard.mockResolvedValueOnce({
            status: 'error',
            error: { message: 'Clipboard unavailable' },
        });

        await expect(clipboard.handleAction()).rejects.toThrow('Clipboard unavailable');
        expect(editor.state.doc).toBe(doc);
        expect(editor.state.selection).toBe(selection);
        expect(clipboard.isPending).toBe(false);
    });

    it('discards pending paste after switching editors', async () => {
        const first = createEditor('<p>First</p>');
        const second = createEditor('<p>Second</p>');
        const current = shallowRef(first);
        const clipboard = mountClipboard(current, 'paste');
        const read = deferred<{ status: 'ok'; data: EditorClipboardContent }>();

        tauri.readClipboard.mockReturnValueOnce(read.promise);
        const pending = clipboard.handleAction();
        current.value = second;
        read.resolve({ status: 'ok', data: { html: '', text: 'Pasted' } });

        expect(await pending).toBe(false);
        expect(first.getText()).toBe('First');
        expect(second.getText()).toBe('Second');
    });

    it('replaces plain-pasted URLs and preserves regular paste linking with undo', async () => {
        const editor = createEditor('<p>Selected text</p>');
        editor.commands.setTextSelection({ from: 1, to: 14 });
        const url = 'https://example.com/';
        const plainClipboard = mountClipboard(editor, 'pastePlain');
        tauri.readClipboard.mockResolvedValueOnce({ status: 'ok', data: { html: '', text: url } });

        expect(await plainClipboard.handleAction()).toBe(true);
        expect(editor.getText()).toBe(url);
        expect(editor.commands.undo()).toBe(true);
        expect(editor.getHTML()).toBe('<p>Selected text</p>');

        editor.commands.setTextSelection({ from: 1, to: 14 });
        const clipboard = mountClipboard(editor, 'paste');
        tauri.readClipboard.mockResolvedValueOnce({ status: 'ok', data: { html: '', text: url } });

        expect(await clipboard.handleAction()).toBe(true);
        expect(editor.getText()).toBe('Selected text');
        expect(editor.view.dom.querySelector('a')?.getAttribute('href')).toBe(url);
        expect(editor.commands.undo()).toBe(true);
        expect(editor.getHTML()).toBe('<p>Selected text</p>');
    });

    it('keeps the selection when a paste handler only deletes it', async () => {
        const editor = createEditor('<p>Keep this</p>');
        editor.commands.setTextSelection({ from: 1, to: 10 });
        const { doc, selection } = editor.state;
        const clipboard = mountClipboard(editor, 'paste');
        editor.setOptions({
            editorProps: {
                handlePaste: (view) => {
                    view.dispatch(view.state.tr.deleteSelection());
                    return true;
                },
            },
        });
        tauri.readClipboard.mockResolvedValueOnce({
            status: 'ok',
            data: { html: '', text: 'Pasted' },
        });

        await expect(clipboard.handleAction()).rejects.toThrow('no content');
        expect(editor.state.doc).toBe(doc);
        expect(editor.state.selection.eq(selection)).toBe(true);
    });

    it.each([
        {
            content: '<p>Before After</p>',
            from: 8,
            to: 8,
            text: 'https://example.com/',
            expectedText: 'Before https://example.com/After',
        },
        {
            content: '<p>Selected text</p>',
            from: 1,
            to: 14,
            text: 'First\r\nSecond <value>',
            expectedHtml: '<p>First</p><p>Second &lt;value&gt;</p>',
        },
        {
            content: '<pre><code>Selected text</code></pre><p></p>',
            from: 1,
            to: 14,
            text: 'First\r\nhttps://example.com/',
            expectedHtml: '<pre><code>First\nhttps://example.com/</code></pre><p></p>',
        },
    ])('pastes plain text "$text" at $from:$to and supports undo', async (scenario) => {
        const editor = createEditor(scenario.content);
        editor.commands.setTextSelection({ from: scenario.from, to: scenario.to });
        const clipboard = mountClipboard(editor, 'pastePlain');
        tauri.readClipboard.mockResolvedValueOnce({
            status: 'ok',
            data: { html: '<p><strong>Ignored</strong></p>', text: scenario.text },
        });

        expect(await clipboard.handleAction()).toBe(true);
        if (scenario.expectedHtml) {
            expect(editor.getHTML()).toBe(scenario.expectedHtml);
        } else {
            expect(editor.getText()).toBe(scenario.expectedText);
        }
        expect(editor.commands.undo()).toBe(true);
        expect(editor.getHTML()).toBe(scenario.content);
    });

    it.each([
        {
            action: 'paste',
            label: 'Paste',
            clipboardHtml: '<p><strong>Pasted</strong></p>',
            expectedHtml: '<p><strong>Pasted</strong></p>',
        },
        { action: 'paste', label: 'Paste', clipboardHtml: '', expectedHtml: '<p>Pasted</p>' },
        {
            action: 'pastePlain',
            label: 'Paste Without Formatting',
            clipboardHtml: '<p><strong>Pasted</strong></p>',
            expectedHtml: '<p>Pasted</p>',
        },
    ] as const)(
        'handles $label with HTML "$clipboardHtml" at the selected range',
        async ({ action, label, clipboardHtml, expectedHtml }) => {
            const editor = createEditor('<p>Replace</p>');
            editor.commands.setTextSelection({ from: 1, to: 8 });
            const clipboard = mountClipboard(editor, action);
            tauri.readClipboard.mockResolvedValueOnce({
                status: 'ok',
                data: { html: clipboardHtml, text: 'Pasted' },
            });

            expect(clipboard.label).toBe(label);
            expect(await clipboard.handleAction()).toBe(true);
            expect(editor.getHTML()).toBe(expectedHtml);
            expect(editor.commands.undo()).toBe(true);
            expect(editor.getHTML()).toBe('<p>Replace</p>');
        },
    );
});
