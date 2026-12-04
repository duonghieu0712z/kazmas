import type * as DialogModule from '@/providers/dialog';

import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { dismissWorldError, showWorldError } from '@/lib/world-notifications';
import { AlertDialogButtons, AlertDialogKind, AlertDialogResult } from '@/providers/dialog';
import { useWorldStore } from '@/stores/world';

import { deferred, manifest } from '../../tests/support/fixtures';
import { tauri } from '../../tests/unit/tauri';
import { closeWorld, listenForWindowClose, newWorld, openWorld } from './world';

const dialogs = vi.hoisted(() => ({
    save: vi.fn(),
    create: vi.fn(),
    placement: vi.fn(),
    flush: vi.fn(),
    error: vi.fn(),
}));
const windowApi = vi.hoisted(() => ({
    onCloseRequested: vi.fn(),
    destroy: vi.fn(),
}));
vi.mock('@tauri-apps/api/window', () => ({ getCurrentWindow: () => windowApi }));
vi.mock('@/lib/world-notifications', () => ({
    showWorldError: vi.fn(),
    dismissWorldError: vi.fn(),
}));

vi.mock('@/dialogs', () => ({
    openSaveWorldDialog: dialogs.save,
    openNewWorldDialog: dialogs.create,
    openWindowPlacementDialog: dialogs.placement,
}));
vi.mock('@/lib/document-saves', () => ({ flushDocumentSaves: dialogs.flush }));
vi.mock('@/providers/dialog', async (importOriginal) => ({
    ...(await importOriginal<typeof DialogModule>()),
    openAlertDialog: dialogs.error,
}));

describe('world actions', () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        windowApi.onCloseRequested.mockReset().mockResolvedValue(undefined);
        windowApi.destroy.mockReset().mockResolvedValue(undefined);
        for (const mock of Object.values(dialogs)) {
            mock.mockReset();
        }
        dialogs.flush.mockResolvedValue(undefined);
        dialogs.placement.mockResolvedValue(AlertDialogResult.No);
    });

    it('waits for document writes before checking dirty state', async () => {
        const store = useWorldStore();
        store.setManifest(manifest());
        dialogs.flush.mockImplementation(async () => store.markDirty());
        dialogs.save.mockResolvedValue(AlertDialogResult.Cancel);
        await closeWorld();
        expect(dialogs.save).toHaveBeenCalledWith('world-a');
        expect(tauri.closeWorld).not.toHaveBeenCalled();
    });

    it.each([newWorld, openWorld, closeWorld])(
        'waits for creation before %s checks dirty state',
        async (action) => {
            const store = useWorldStore();
            store.setManifest(manifest());
            const pending = deferred<void>();
            const creation = store.trackCreation(pending.promise.then(() => store.markDirty()));
            dialogs.save.mockResolvedValue(AlertDialogResult.Cancel);

            const transition = action();
            await flushPromises();
            expect(dialogs.flush).not.toHaveBeenCalled();
            expect(dialogs.save).not.toHaveBeenCalled();
            expect(tauri.closeWorld).not.toHaveBeenCalled();

            pending.resolve();
            await creation;
            await transition;
            expect(dialogs.save).toHaveBeenCalledWith('world-a');
            expect(tauri.closeWorld).not.toHaveBeenCalled();
            expect(tauri.open).not.toHaveBeenCalled();
            expect(dialogs.create).not.toHaveBeenCalled();
        },
    );

    it.each([AlertDialogResult.Yes, AlertDialogResult.No, AlertDialogResult.Cancel])(
        'handles the unsaved changes choice %s',
        async (choice) => {
            const store = useWorldStore();
            store.setManifest(manifest());
            store.markDirty();
            dialogs.save.mockResolvedValue(choice);
            await closeWorld();
            expect(tauri.executeMenuCommand).toHaveBeenCalledTimes(
                choice === AlertDialogResult.Yes ? 1 : 0,
            );
            expect(tauri.closeWorld).toHaveBeenCalledTimes(
                choice === AlertDialogResult.Cancel ? 0 : 1,
            );
            expect(store.hasWorld).toBe(choice === AlertDialogResult.Cancel);
        },
    );

    it('does not close the world after a package save failure', async () => {
        const store = useWorldStore();
        store.setManifest(manifest());
        store.markDirty();
        dialogs.save.mockResolvedValue(AlertDialogResult.Yes);
        tauri.executeMenuCommand.mockResolvedValue({ status: 'error', error: 'disk full' });
        await closeWorld();
        expect(tauri.closeWorld).not.toHaveBeenCalled();
        expect(store.hasWorld).toBe(true);
    });

    it('reports failed document writes and cancels all world transitions', async () => {
        const store = useWorldStore();
        store.setManifest(manifest());
        dialogs.flush.mockRejectedValue(new Error('Write failed'));
        await newWorld();
        await openWorld();
        await closeWorld();
        expect(dialogs.error).toHaveBeenCalledTimes(3);
        expect(dialogs.error).toHaveBeenCalledWith({
            title: 'Document Save Failed',
            content: 'Write failed',
            kind: AlertDialogKind.Error,
            buttons: AlertDialogButtons.Ok,
        });
        expect(dialogs.save).not.toHaveBeenCalled();
        expect(dialogs.placement).not.toHaveBeenCalled();
        expect(dialogs.create).not.toHaveBeenCalled();
        expect(tauri.open).not.toHaveBeenCalled();
        expect(tauri.closeWorld).not.toHaveBeenCalled();
        expect(store.worldName).toBe('world-a');
    });

    it('creates a world and uses the returned manifest', async () => {
        dialogs.create.mockResolvedValue({ name: 'New', path: '/test' });
        tauri.createWorld.mockResolvedValue({ status: 'ok', data: manifest('new') });
        await newWorld();
        expect(tauri.createWorld).toHaveBeenCalledWith('New', '/test', false);
        expect(useWorldStore().worldName).toBe('new');
    });

    it('leaves the current world unchanged when opening in a new window', async () => {
        const store = useWorldStore();
        store.setManifest(manifest());
        dialogs.placement.mockResolvedValue(AlertDialogResult.Yes);
        tauri.open.mockResolvedValue('/test.kazmas');
        tauri.openWorld.mockResolvedValue({ status: 'ok', data: null });
        await openWorld();
        expect(tauri.openWorld).toHaveBeenCalledWith('/test.kazmas', true);
        expect(store.worldName).toBe('world-a');
    });

    it('cancels file selection and window placement without invoking commands', async () => {
        tauri.open.mockResolvedValue(null);
        await openWorld();
        expect(tauri.openWorld).not.toHaveBeenCalled();
        useWorldStore().setManifest(manifest());
        dialogs.placement.mockResolvedValue(AlertDialogResult.Cancel);
        await newWorld();
        expect(dialogs.create).not.toHaveBeenCalled();
    });

    it('keeps the existing manifest after open and close command failures', async () => {
        const store = useWorldStore();
        store.setManifest(manifest());
        tauri.open.mockResolvedValue('/corrupt.kazmas');
        tauri.openWorld.mockResolvedValue({ status: 'error', error: 'Invalid package' });
        tauri.closeWorld.mockResolvedValue({ status: 'error', error: 'Close failed' });
        await openWorld();
        await closeWorld();
        expect(store.worldName).toBe('world-a');
    });

    const initializeWindow = async () => {
        const store = useWorldStore();
        tauri.getWorld.mockResolvedValue({ status: 'ok', data: manifest() });
        await store.initWorld();
        await listenForWindowClose();
        const listener = windowApi.onCloseRequested.mock.lastCall![0] as (event: {
            preventDefault: () => void;
        }) => Promise<void>;
        return { store, listener };
    };

    it.each([AlertDialogResult.Yes, AlertDialogResult.No, AlertDialogResult.Cancel])(
        'handles native window close choice %s without destroying early',
        async (choice) => {
            const { store, listener } = await initializeWindow();
            store.markDirty();
            const confirmation = deferred<AlertDialogResult>();
            dialogs.save.mockReturnValueOnce(confirmation.promise);
            const preventDefault = vi.fn();
            const closing = listener({ preventDefault });
            expect(preventDefault).toHaveBeenCalledExactlyOnceWith();
            await flushPromises();
            expect(store.isTransitioning).toBe(true);
            expect(windowApi.destroy).not.toHaveBeenCalled();
            confirmation.resolve(choice);
            await closing;
            expect(tauri.executeMenuCommand).toHaveBeenCalledTimes(
                choice === AlertDialogResult.Yes ? 1 : 0,
            );
            expect(windowApi.destroy).toHaveBeenCalledTimes(
                choice === AlertDialogResult.Cancel ? 0 : 1,
            );
            expect(store.isTransitioning).toBe(false);
            if (choice === AlertDialogResult.Cancel) {
                expect(store.isDirty).toBe(true);
                expect(dismissWorldError).not.toHaveBeenCalled();
            }
        },
    );

    it('keeps the window and error visible after a failed save and permits retry', async () => {
        const { store, listener } = await initializeWindow();
        store.markDirty();
        dialogs.save.mockResolvedValue(AlertDialogResult.Yes);
        tauri.executeMenuCommand.mockResolvedValueOnce({
            status: 'error',
            error: { message: 'Disk full' },
        });
        await listener({ preventDefault: vi.fn() });
        expect(windowApi.destroy).not.toHaveBeenCalled();
        expect(store.isDirty).toBe(true);
        expect(store.isTransitioning).toBe(false);
        expect(showWorldError).toHaveBeenCalledWith(
            'Could not save your changes',
            expect.stringContaining('Your draft is still open'),
        );
        expect(dismissWorldError).not.toHaveBeenCalled();
        await listener({ preventDefault: vi.fn() });
        expect(windowApi.destroy).toHaveBeenCalledTimes(1);
        expect(dismissWorldError).toHaveBeenCalledTimes(1);
    });

    it('prevents duplicate close requests and competing world transitions', async () => {
        const { store, listener } = await initializeWindow();
        store.markDirty();
        const confirmation = deferred<AlertDialogResult>();
        dialogs.save.mockReturnValueOnce(confirmation.promise);
        const closing = listener({ preventDefault: vi.fn() });
        await flushPromises();
        const preventDefault = vi.fn();
        await listener({ preventDefault });
        await newWorld();
        await openWorld();
        expect(preventDefault).toHaveBeenCalledTimes(1);
        expect(dialogs.save).toHaveBeenCalledTimes(1);
        expect(dialogs.create).not.toHaveBeenCalled();
        expect(tauri.open).not.toHaveBeenCalled();
        confirmation.resolve(AlertDialogResult.No);
        await closing;
        expect(windowApi.destroy).toHaveBeenCalledTimes(1);
        expect(store.isTransitioning).toBe(false);
    });

    it('keeps the window open when a pending document write fails', async () => {
        const { listener } = await initializeWindow();
        dialogs.flush.mockRejectedValueOnce(new Error('Write failed'));
        await listener({ preventDefault: vi.fn() });
        expect(dialogs.error).toHaveBeenCalledWith(
            expect.objectContaining({
                title: 'Document Save Failed',
                content: 'Write failed',
            }),
        );
        expect(windowApi.destroy).not.toHaveBeenCalled();
        expect(dialogs.save).not.toHaveBeenCalled();
    });
});
