import { getCurrentWindow } from '@tauri-apps/api/window';
import { open } from '@tauri-apps/plugin-dialog';

import { openNewWorldDialog, openSaveWorldDialog, openWindowPlacementDialog } from '@/dialogs';
import { commands, EXTENSION } from '@/generated/bindings';
import { flushDocumentSaves } from '@/lib/document-saves';
import { dismissWorldError, showWorldError } from '@/lib/world-notifications';
import {
    AlertDialogButtons,
    AlertDialogKind,
    AlertDialogResult,
    openAlertDialog,
} from '@/providers/dialog';
import { useWorldStore } from '@/stores/world';

export async function newWorld() {
    await runWorldTransition('New World Failed', async () => {
        const world = useWorldStore();
        const newWindow = world.hasWorld ? await chooseNewWindow() : false;
        if (newWindow === null) {
            return;
        }

        const input = await openNewWorldDialog();
        if (!input) {
            return;
        }

        const result = await commands.createWorld(input.name, input.path, newWindow);
        if (result.status === 'ok' && result.data) {
            world.setManifest(result.data);
        }
    });
}

export async function openWorld() {
    await runWorldTransition('Open World Failed', async () => {
        const world = useWorldStore();
        const newWindow = world.hasWorld ? await chooseNewWindow() : false;
        if (newWindow === null) {
            return;
        }

        const file = await open({
            title: 'Open World',
            multiple: false,
            directory: false,
            canCreateDirectories: false,
            filters: [
                {
                    name: 'Kazmas World',
                    extensions: [EXTENSION],
                },
            ],
        });
        if (!file) {
            return;
        }

        const result = await commands.openWorld(file, newWindow);
        if (result.status === 'ok' && result.data) {
            world.setManifest(result.data);
        }
    });
}

export async function closeWorld() {
    await runWorldTransition('Close World Failed', async () => {
        const result = await commands.closeWorld();
        if (result.status === 'error') {
            throw new Error(result.error.message);
        }

        const world = useWorldStore();
        world.clearManifest();
    });
}

export async function listenForWindowClose() {
    const window = getCurrentWindow();
    await window.onCloseRequested(async (event) => {
        event.preventDefault();
        await runWorldTransition(
            'Close Window Failed',
            async () => {
                await window.destroy();
            },
            useWorldStore().initWorld,
        );
    });
}

async function runWorldTransition(
    title: string,
    transition: () => Promise<void>,
    initialize?: () => Promise<void>,
) {
    const world = useWorldStore();
    if (world.isTransitioning) {
        return;
    }

    const focusTarget = document.activeElement;
    world.isTransitioning = true;
    try {
        await initialize?.();
        const worldId = world.manifest?.id;
        if (await confirmWorldTransition()) {
            await transition();
            if (world.manifest?.id !== worldId) {
                dismissWorldError();
            }
        }
    } catch (error) {
        showWorldError(title, errorMessage(error));
    } finally {
        world.isTransitioning = false;
        await nextTick();
        if (focusTarget instanceof HTMLElement && focusTarget.isConnected) {
            focusTarget.focus({ preventScroll: true });
        }
    }
}

async function confirmWorldTransition() {
    const world = useWorldStore();
    await world.waitForCreations();
    try {
        await flushDocumentSaves();
        await world.waitForCreations();
    } catch (error) {
        await openAlertDialog({
            title: 'Document Save Failed',
            content: errorMessage(error),
            kind: AlertDialogKind.Error,
            buttons: AlertDialogButtons.Ok,
        });
        return false;
    }

    if (!world.isDirty) {
        return true;
    }

    const result = await openSaveWorldDialog(world.worldName ?? undefined);
    if (result === AlertDialogResult.Yes) {
        try {
            const saveResult = await commands.executeMenuCommand('save');
            if (saveResult.status === 'error') {
                throw new Error(saveResult.error.message);
            }
            dismissWorldError();
            return true;
        } catch {
            showWorldError(
                'Could not save your changes',
                'Your draft is still open. Try again or use Save As to choose another location.',
            );
            return false;
        }
    }

    return result === AlertDialogResult.No;
}

function errorMessage(error: unknown) {
    return error instanceof Error ? error.message : String(error);
}

async function chooseNewWindow() {
    const result = await openWindowPlacementDialog();
    switch (result) {
        case AlertDialogResult.Yes:
            return true;
        case AlertDialogResult.No:
            return false;
        default:
            return null;
    }
}
