import type { EditorClipboardContent } from '@/generated/bindings';

import { commands } from '@/generated/bindings';

export async function readClipboard() {
    const result = await commands.readClipboard();

    if (result.status === 'error') {
        throw new Error(result.error.message);
    }

    return result.data;
}

export async function writeClipboard(content: EditorClipboardContent) {
    const result = await commands.writeClipboard(content);

    if (result.status === 'error') {
        throw new Error(result.error.message);
    }
}
