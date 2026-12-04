import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { showWorldError } from '@/lib/world-notifications';
import { useWorldStore } from '@/stores/world';

import { deferred } from '../../tests/support/fixtures';
import { tauri } from '../../tests/unit/tauri';
import { executeMenuCommand } from './commands';

const handlers = vi.hoisted(() => ({
    flush: vi.fn(),
    create: vi.fn(),
    open: vi.fn(),
    close: vi.fn(),
    about: vi.fn(),
}));
vi.mock('@/lib/world-notifications', () => ({ showWorldError: vi.fn() }));
vi.mock('@/lib/document-saves', () => ({ flushDocumentSaves: handlers.flush }));
vi.mock('@/actions/world', () => ({
    newWorld: handlers.create,
    openWorld: handlers.open,
    closeWorld: handlers.close,
}));
vi.mock('@/dialogs', () => ({ openAboutDialog: handlers.about }));

describe('menu command ordering', () => {
    beforeEach(() => setActivePinia(createPinia()));

    it.each(['save', 'save-as', 'close-window', 'quit', 'reload-window'] as const)(
        'waits for pending writes before %s',
        async (command) => {
            const pending = deferred<void>();
            handlers.flush.mockReturnValueOnce(pending.promise);
            const execution = executeMenuCommand(command);
            expect(tauri.executeMenuCommand).not.toHaveBeenCalled();
            pending.resolve();
            await execution;
            expect(tauri.executeMenuCommand).toHaveBeenCalledExactlyOnceWith(command);
        },
    );

    it.each(['save', 'reload-window'] as const)(
        'does not execute %s when a document flush fails',
        async (command) => {
            handlers.flush.mockRejectedValueOnce(new Error('Write failed'));
            await expect(executeMenuCommand(command)).rejects.toThrow('Write failed');
            expect(tauri.executeMenuCommand).not.toHaveBeenCalled();
        },
    );

    it.each(['save', 'save-as', 'close-window', 'quit', 'reload-window'] as const)(
        'waits for pending creation before %s',
        async (command) => {
            const pending = deferred<void>();
            const creation = useWorldStore().trackCreation(pending.promise);
            const execution = executeMenuCommand(command);
            await flushPromises();
            expect(tauri.executeMenuCommand).not.toHaveBeenCalled();
            pending.resolve();
            await creation;
            await execution;
            expect(tauri.executeMenuCommand).toHaveBeenCalledExactlyOnceWith(command);
        },
    );

    it('dispatches world commands to the frontend action', async () => {
        await executeMenuCommand('new-world');
        expect(handlers.create).toHaveBeenCalledTimes(1);
        expect(tauri.executeMenuCommand).not.toHaveBeenCalled();
    });

    it('ignores menu actions while a world transition is pending', async () => {
        useWorldStore().isTransitioning = true;
        await executeMenuCommand('close-window');
        await executeMenuCommand('save');
        await executeMenuCommand('new-world');
        expect(handlers.flush).not.toHaveBeenCalled();
        expect(handlers.create).not.toHaveBeenCalled();
        expect(tauri.executeMenuCommand).not.toHaveBeenCalled();
    });

    it('rechecks the transition lock after waiting for document writes', async () => {
        const pending = deferred<void>();
        handlers.flush.mockReturnValueOnce(pending.promise);
        const saving = executeMenuCommand('save');
        await flushPromises();
        useWorldStore().isTransitioning = true;
        pending.resolve();
        await saving;
        expect(tauri.executeMenuCommand).not.toHaveBeenCalled();
    });

    it('shows a notification and cancels closing the window after a document write fails', async () => {
        handlers.flush.mockRejectedValueOnce(new Error('Write failed'));
        await executeMenuCommand('close-window');
        expect(tauri.executeMenuCommand).not.toHaveBeenCalled();
        expect(showWorldError).toHaveBeenCalledWith(
            'Document Save Failed',
            'Your draft is still open. Try again.',
        );
    });
});
