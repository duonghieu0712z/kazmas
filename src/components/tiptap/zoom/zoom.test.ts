import StarterKit from '@tiptap/starter-kit';
import { Editor } from '@tiptap/vue-3';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';

import { ZoomControls, ZoomSliderControls } from '.';

describe('editor zoom controls', () => {
    const editors: Editor[] = [];

    afterEach(() => {
        for (const editor of editors.splice(0)) {
            editor.destroy();
        }
    });

    it('keeps the input, step buttons, and slider in sync without changing the document', async () => {
        const editor = new Editor({ extensions: [StarterKit], content: '<p>Original</p>' });
        editors.push(editor);
        editor.commands.setTextSelection(4);
        const { doc, selection } = editor.state;

        const level = ref(100);
        const bindZoom = () => ({
            editor,
            modelValue: level.value,
            'onUpdate:modelValue': (value: number) => {
                level.value = value;
            },
            showTooltip: false,
        });
        const host = mount(
            defineComponent({
                setup: () => () =>
                    h('div', [h(ZoomControls, bindZoom()), h(ZoomSliderControls, bindZoom())]),
            }),
        );
        const controls = host.getComponent(ZoomControls);
        const sliderControls = host.getComponent(ZoomSliderControls);
        const input = controls.get<HTMLInputElement>('input');
        const sliderInput = sliderControls.get<HTMLInputElement>('input');
        const slider = sliderControls.get('[role="slider"]');

        await nextTick();
        expect(slider.attributes('aria-valuenow')).toBe('50');
        expect(slider.attributes('aria-valuetext')).toBe('100%');

        await controls.get('[aria-label="Zoom in"]').trigger('click');
        expect(input.element.value).toBe('110%');
        expect(sliderInput.element.value).toBe('110%');
        expect(slider.attributes('aria-valuetext')).toBe('110%');

        await slider.trigger('keydown', { key: 'End' });
        expect(input.element.value).toBe('500%');
        expect(sliderControls.get('[aria-label="Zoom in"]').attributes()).toHaveProperty(
            'disabled',
        );

        await slider.trigger('keydown', { key: 'Home' });
        expect(input.element.value).toBe('20%');
        expect(sliderControls.get('[aria-label="Zoom out"]').attributes()).toHaveProperty(
            'disabled',
        );

        await input.setValue('100');
        await input.trigger('keydown', { key: 'Enter' });
        expect(sliderInput.element.value).toBe('100%');
        expect(slider.attributes('aria-valuenow')).toBe('50');
        expect(editor.state.doc).toBe(doc);
        expect(editor.state.selection.eq(selection)).toBe(true);
    });
});
