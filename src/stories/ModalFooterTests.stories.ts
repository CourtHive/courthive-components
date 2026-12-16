/**
 * A modal's footer keeps every button inside the modal, however long the labels.
 *
 * The footer is a right-justified flex row. Before it wrapped, buttons wider than the modal overflowed off its LEFT
 * edge: a 500px "Start Time Warp" modal with Cancel, "Last change · Mon Dec 14 14:39" and "Now · Mon Dec 14 14:46"
 * put Cancel out past the dialog. Now the row wraps, and each button sits within the footer.
 */
import { cModal } from '../components/modal/cmodal';
import { expect } from 'storybook/test';

import type { Meta, StoryObj } from '@storybook/html-vite';

const meta: Meta = {
  title: 'Foundations/Modal/Tests/Footer',
  tags: ['!dev']
};
export default meta;

const MODAL = 'section[id^="cmdl-"]';

function closeAll(): void {
  for (let attempt = 0; attempt < 6 && document.querySelector(MODAL); attempt += 1) cModal.close();
}

export const LongButtonsWrapInside: StoryObj = {
  name: 'Buttons wider than the modal wrap inside it, none past either edge',
  render: () => document.createElement('div'),
  play: async () => {
    closeAll();
    cModal.open({
      title: 'Start Time Warp',
      content: 'The tournament is under way. Start the warp clock where the record last changed, or now?',
      buttons: [
        { label: 'Cancel', close: true },
        { label: 'Last change · Mon Dec 14 14:39', intent: 'is-info', close: true },
        { label: 'Now · Mon Dec 14 14:46', intent: 'is-primary', close: true }
      ],
      config: { padding: '.5', content: { padding: '1' }, maxWidth: 360 }
    });

    const footer = document.querySelector<HTMLElement>(`${MODAL} .chc-modal-footer`)!;
    const bounds = footer.getBoundingClientRect();
    const buttons = [...footer.querySelectorAll<HTMLButtonElement>('button')];
    await expect(buttons).toHaveLength(3);
    for (const button of buttons) {
      const rect = button.getBoundingClientRect();
      await expect(rect.left).toBeGreaterThanOrEqual(bounds.left);
      await expect(rect.right).toBeLessThanOrEqual(bounds.right + 0.5);
    }
    // the three did not fit one row: wrapping, not shrinking, is what kept them in
    const rows = new Set(buttons.map((button) => Math.round(button.getBoundingClientRect().top)));
    await expect(rows.size).toBeGreaterThan(1);
    closeAll();
  }
};
