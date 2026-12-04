import { expect, test } from './fixtures';

test('notification lifetimes follow their severity without reactive component warnings', async ({
    page,
    workspace,
}) => {
    const warnings: string[] = [];
    page.on('console', (message) => {
        if (message.type() === 'warning' || message.type() === 'error') {
            warnings.push(message.text());
        }
    });
    await page.clock.install();
    await workspace.open('empty');
    await page.mouse.move(1, 1);

    for (const type of ['success', 'info', 'warning', 'error'] as const) {
        await page.evaluate((severity) => {
            window.__kazmasTest.notify(severity, severity, `${severity} notification`, 'Details');
        }, type);
    }

    const notifications = page.locator('[data-sonner-toast]');
    await expect(notifications).toHaveCount(4);
    await page.clock.fastForward(7000);
    await expect(notifications.filter({ hasText: 'success notification' })).toHaveCount(0);
    await expect(notifications.filter({ hasText: 'info notification' })).toHaveCount(0);
    await expect(notifications.filter({ hasText: 'warning notification' })).toBeVisible();
    await expect(notifications.filter({ hasText: 'error notification' })).toBeVisible();
    expect(warnings.filter((message) => message.includes('made a reactive object'))).toEqual([]);
});

test('notification queue shows three at a time and closes only the chosen notification', async ({
    page,
    workspace,
}) => {
    await workspace.open('empty');
    for (let index = 0; index < 5; index++) {
        await page.evaluate((value) => {
            window.__kazmasTest.notify(`queue-${value}`, 'error', `Failure ${value}`, 'Details');
        }, index);
    }
    const notifications = page.locator('[data-sonner-toast]');
    const visible = page.locator('[data-sonner-toast]:visible');
    await expect(notifications).toHaveCount(5);
    await expect(visible).toHaveCount(3);
    const chosen = notifications.filter({ hasText: 'Failure 3' });
    await chosen.locator('[data-close-button]').click();
    await expect(chosen).toHaveCount(0);
    await expect(visible).toHaveCount(3);
    await expect(notifications.filter({ hasText: 'Failure 2' })).toBeVisible();
    await expect(notifications.filter({ hasText: 'Failure 4' })).toBeVisible();
});

test('long notification expands inline, scrolls, and collapses without overlapping its neighbor', async ({
    page,
    workspace,
}) => {
    await workspace.open('empty');
    await page.evaluate(() => {
        window.__kazmasTest.notify('neighbor', 'error', 'Other failure', 'Keep this visible');
        const details = Array.from(
            { length: 30 },
            (_, index) => `Detail ${index}: the original document remains available for a retry.`,
        ).join('\n\n');
        window.__kazmasTest.notify('long', 'error', 'Long failure', details);
    });
    const notification = page.locator('[data-sonner-toast]').filter({ hasText: 'Long failure' });
    const neighbor = page.locator('[data-sonner-toast]').filter({ hasText: 'Other failure' });
    const toggle = notification.getByRole('button', { name: 'Expand notification details' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(neighbor.getByRole('button', { name: 'Expand notification details' })).toHaveCount(
        0,
    );
    const previewHeight = (await notification.boundingBox())!.height;
    await toggle.click();
    await expect(
        notification.getByRole('button', { name: 'Collapse notification details' }),
    ).toHaveAttribute('aria-expanded', 'true');
    await expect
        .poll(async () => (await notification.boundingBox())!.height)
        .toBeGreaterThan(previewHeight);
    const viewport = notification.locator('[data-slot="scroll-area-viewport"]');
    expect(await viewport.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(
        true,
    );
    await expect
        .poll(async () => {
            const first = (await notification.boundingBox())!;
            const second = (await neighbor.boundingBox())!;
            return first.y + first.height <= second.y || second.y + second.height <= first.y;
        })
        .toBe(true);
    await notification.getByRole('button', { name: 'Collapse notification details' }).click();
    await expect(
        notification.getByRole('button', { name: 'Expand notification details' }),
    ).toHaveAttribute('aria-expanded', 'false');
    await expect(neighbor).toBeVisible();
    await expect.poll(async () => (await notification.boundingBox())!.height).toBe(previewHeight);
});
