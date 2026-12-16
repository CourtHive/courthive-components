/**
 * Structure — team logos on player sides (CA, 2026-12-16).
 *
 * An individual side shows its player's FIRST team's logo. A pair shows the logo only when both players' first team
 * is the same; from two teams it shows a circle halved into each team logo's dominant colour, a half neutral where
 * that player's team has no logo. The colour is read from the image on a canvas, so this runs in a real browser.
 *
 * Run as tests: `pnpm test:stories` (Storybook's Vitest integration, headless Chromium)
 */

import { renderStructure } from '../components/renderStructure/renderStructure';
import { renderTeamLogo } from '../components/renderStructure/renderTeamLogo';
import { generateEventData } from '../data/generateEventData';
import { compositions } from '../compositions/compositions';
import type { Meta, StoryObj } from '@storybook/html-vite';
import { expect, waitFor } from 'storybook/test';

const meta: Meta = {
  title: 'Draws/Structure/Tests/Team Logos',
  // A play-function test: hidden from the sidebar, still run by `pnpm test:stories`.
  tags: ['!dev']
};
export default meta;

const HOST_TESTID = 'team-logo-host';
const RED = 'rgb(220, 20, 30)';
const BLUE = 'rgb(20, 40, 200)';
const SPLIT = '.chc-team-logo-split';

// a logo image: a white field (the backdrop the colour reading skips) around a block of one colour
function logoOf(color: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = 20;
  canvas.height = 20;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, 20, 20);
  context.fillStyle = color;
  context.fillRect(4, 4, 12, 12);
  return canvas.toDataURL('image/png');
}

const membership = (teamId: string, logo?: string) => ({
  participantId: teamId,
  participantName: `Team ${teamId}`,
  ...(logo && { onlineResources: [{ name: 'logo', resourceType: 'URL', identifier: logo }] })
});
const player = (name: string, teams: any[]) => ({ participantId: name, participantName: name, teams });
const pair = (...individualParticipants: any[]) => ({ participantId: 'pair', individualParticipants });

const renderHost = () => {
  const container = document.createElement('div');
  container.dataset.testid = HOST_TESTID;
  return container;
};
const hostOf = (canvasElement: HTMLElement) =>
  canvasElement.querySelector(`[data-testid="${HOST_TESTID}"]`) as HTMLElement;

// the two colours the split circle's background is drawn with, once they resolve
const splitColors = (element: HTMLElement) => {
  const circle = element.querySelector<HTMLElement>(SPLIT)!;
  return getComputedStyle(circle).backgroundImage.match(/rgb\([^)]*\)/g) ?? [];
};

export const PlayersShowTheirFirstTeamLogo: StoryObj = {
  render: renderHost,
  play: async ({ canvasElement }) => {
    const host = hostOf(canvasElement);
    const red = logoOf(RED);
    const blue = logoOf(BLUE);
    const { eventData } = generateEventData({ drawSize: 4, completeAllMatchUps: true }) || {};
    const matchUps = Object.values(eventData.drawsData[0].structures[0].roundMatchUps).flat() as any[];

    // every player on team a (logo red), also on team b (logo blue): the FIRST team's logo is shown
    const withTeams = matchUps.map((matchUp) => ({
      ...matchUp,
      sides: matchUp.sides?.map((side: any) =>
        side.participant
          ? { ...side, participant: { ...side.participant, teams: [membership('a', red), membership('b', blue)] } }
          : side
      )
    }));
    const structure = renderStructure({
      composition: { ...compositions.Australian, configuration: { teamLogo: true } },
      matchUps: withTeams
    });
    host.appendChild(structure);
    const sides = structure.querySelectorAll('.tmx-p').length;
    const images = [...structure.querySelectorAll<HTMLImageElement>('.chc-team-logo img')];
    expect(sides).toBeGreaterThan(0);
    expect(images.length).toBe(sides);
    expect(images.every((img) => img.getAttribute('src') === red)).toBe(true);
    expect(images[0].alt).toBe('Team a logo');
  }
};

export const PairsShareALogoOrSplitTheirColors: StoryObj = {
  render: renderHost,
  play: async ({ canvasElement }) => {
    const host = hostOf(canvasElement);
    const red = logoOf(RED);
    const blue = logoOf(BLUE);

    // both players on team a: that logo
    const shared = renderTeamLogo({
      participant: pair(player('p1', [membership('a', red)]), player('p2', [membership('a', red)]))
    })!;
    expect(shared.querySelector('img')?.getAttribute('src')).toBe(red);
    expect(shared.querySelector(SPLIT)).toBeNull();

    // from two teams: a circle in each logo's dominant colour, first player's on the left
    const split = renderTeamLogo({
      participant: pair(player('p1', [membership('a', red)]), player('p2', [membership('b', blue)]))
    })!;
    host.appendChild(split);
    expect(split.querySelector('img')).toBeNull();
    expect(split.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('Team a / Team b');
    await waitFor(() => expect(splitColors(split)).toEqual([RED, BLUE]));

    // a partner whose team has no logo: that half stays the neutral token
    const oneLogo = renderTeamLogo({
      participant: pair(player('p1', [membership('c')]), player('p2', [membership('b', blue)]))
    })!;
    host.appendChild(oneLogo);
    const neutral = getComputedStyle(oneLogo.querySelector(SPLIT)!).getPropertyValue('--chc-border-secondary').trim();
    expect(neutral).not.toBe('');
    await waitFor(() => expect(splitColors(oneLogo)[1]).toBe(BLUE));
    expect(splitColors(oneLogo)).toHaveLength(2);
    expect(splitColors(oneLogo)[0]).not.toBe(BLUE);

    // no team logo at all: nothing
    expect(renderTeamLogo({ participant: pair(player('p1', [membership('a')]), player('p2', [])) })).toBeUndefined();
  }
};
