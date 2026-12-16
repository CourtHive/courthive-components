import { participantLogoUrl, sideLogo } from '../renderTeamLogo';
import { dominantColor } from '../logoDominantColor';
import { describe, it, expect } from 'vitest';

/**
 * A side shows a logo only when its participant carries one (CA, 2026-12-16): the `logo` entry of its
 * `onlineResources`, as team records hold it. Before, every side drew a bundled demo image picked by hashing its
 * participantId, so logos appeared where no team existed.
 */
const LOGO = 'https://example.org/teams/touch-and-go.png';
const team = (onlineResources: any[]) => ({ participantName: 'Touch and Go', onlineResources });

describe('participantLogoUrl', () => {
  it("is the team's logo resource", () => {
    expect(
      participantLogoUrl(team([{ name: 'logo', identifier: LOGO, resourceType: 'URL', resourceSubType: 'IMAGE' }]))
    ).toBe(LOGO);
  });

  it('is nothing for a participant without one, or no participant', () => {
    expect(participantLogoUrl({ participantName: 'Rosalind Lem' })).toBeUndefined();
    expect(participantLogoUrl(team([]))).toBeUndefined();
    expect(participantLogoUrl(undefined)).toBeUndefined();
  });

  it('ignores another resource, an empty address, and an address that is not an image location', () => {
    expect(participantLogoUrl(team([{ name: 'website', identifier: LOGO, resourceType: 'URL' }]))).toBeUndefined();
    expect(participantLogoUrl(team([{ name: 'logo', identifier: '  ' }]))).toBeUndefined();
    expect(participantLogoUrl(team([{ name: 'logo', identifier: 'javascript:alert(1)' }]))).toBeUndefined();
  });

  it('takes an embedded image', () => {
    const embedded = 'data:image/png;base64,iVBORw0KGgo=';
    expect(participantLogoUrl(team([{ name: 'Logo', identifier: embedded }]))).toBe(embedded);
  });
});

// an individual's hydrated team memberships, each carrying its team's logo
const resource = (identifier: string) => [{ name: 'logo', identifier, resourceType: 'URL' }];
const member = (teamId?: string, logo?: string) => ({
  participantName: `member of ${teamId}`,
  teams: teamId
    ? [{ participantId: teamId, participantName: `Team ${teamId}`, ...(logo && { onlineResources: resource(logo) }) }]
    : []
});
const A = 'https://example.org/a.png';
const B = 'https://example.org/b.png';

describe('sideLogo', () => {
  it("is a participant's own logo first", () => {
    expect(sideLogo({ participantName: 'T', onlineResources: resource(A) })).toEqual({
      kind: 'image',
      logo: { src: A, teamName: 'T' }
    });
  });

  it("is an individual's first team logo", () => {
    const individual = {
      teams: [
        { participantId: 'a', participantName: 'Team a', onlineResources: resource(A) },
        { participantId: 'b', participantName: 'Team b', onlineResources: resource(B) }
      ]
    };
    expect(sideLogo(individual)).toEqual({ kind: 'image', logo: { src: A, teamId: 'a', teamName: 'Team a' } });
    expect(sideLogo(member('a'))).toBeUndefined();
    expect(sideLogo(member())).toBeUndefined();
  });

  it("is a pair's shared team logo when both players' first team is the same", () => {
    const logo = sideLogo({ individualParticipants: [member('a', A), member('a', A)] });
    expect(logo).toEqual({ kind: 'image', logo: { src: A, teamId: 'a', teamName: 'Team a' } });
  });

  it('is a split for a pair from two teams, a half without a logo left empty', () => {
    expect(sideLogo({ individualParticipants: [member('a', A), member('b', B)] })).toEqual({
      kind: 'split',
      logos: [
        { src: A, teamId: 'a', teamName: 'Team a' },
        { src: B, teamId: 'b', teamName: 'Team b' }
      ]
    });
    expect(sideLogo({ individualParticipants: [member(), member('b', B)] })).toEqual({
      kind: 'split',
      logos: [{}, { src: B, teamId: 'b', teamName: 'Team b' }]
    });
  });

  it('is nothing for a pair with no team logo', () => {
    expect(sideLogo({ individualParticipants: [member('a'), member('b')] })).toBeUndefined();
    expect(sideLogo({ individualParticipants: [member('a'), member('a')] })).toBeUndefined();
    expect(sideLogo({ individualParticipants: [member(), member()] })).toBeUndefined();
  });
});

describe('dominantColor', () => {
  const pixels = (...runs: [number, number[]][]) => runs.flatMap(([count, rgba]) => Array(count).fill(rgba).flat());

  it('is the most common opaque colour, ignoring a white backdrop and transparency', () => {
    const data = pixels(
      [50, [255, 255, 255, 255]],
      [30, [0, 0, 200, 0]],
      [10, [200, 10, 10, 255]],
      [5, [0, 120, 0, 255]]
    );
    expect(dominantColor(data)).toBe('rgb(200, 10, 10)');
  });

  it('falls back to the backdrop when the logo is only black and white', () => {
    expect(dominantColor(pixels([3, [0, 0, 0, 255]], [5, [250, 250, 250, 255]]))).toBe('rgb(250, 250, 250)');
  });

  it('is nothing for a fully transparent image', () => {
    expect(dominantColor(pixels([4, [10, 20, 30, 0]]))).toBeUndefined();
  });
});
