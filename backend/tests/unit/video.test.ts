import { describe, expect, it } from 'vitest';
import { createMatchVideoSchema } from '@krikbuzz/shared';
import {
  getVideoCtaLabel,
  isSafeHttpsUrl,
  toMatchVideoDTO,
} from '../../src/services/cricket/video.service.js';

describe('Match Video Helpers & Validation', () => {
  it('accepts only https:// URLs and rejects http/javascript/data/malformed URLs', () => {
    expect(isSafeHttpsUrl('https://www.example.com/watch/match-1')).toBe(true);
    expect(isSafeHttpsUrl('http://www.example.com/watch/match-1')).toBe(false);
    expect(isSafeHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpsUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeHttpsUrl('not-a-url')).toBe(false);
    expect(isSafeHttpsUrl(null)).toBe(false);
  });

  it('produces exact required CTA labels for live, full replay, and highlights', () => {
    expect(getVideoCtaLabel({ videoType: 'live', broadcasterName: 'JioHotstar' })).toBe(
      'Watch on JioHotstar'
    );
    expect(getVideoCtaLabel({ videoType: 'full_replay', broadcasterName: 'Sony LIV' })).toBe(
      'Watch Replay'
    );
    expect(getVideoCtaLabel({ videoType: 'highlights', broadcasterName: 'Cricket Australia' })).toBe(
      'Watch Highlights'
    );
  });

  it('validates createMatchVideoSchema strictly for embed authorization & HTTPS', () => {
    const validExternal = createMatchVideoSchema.safeParse({
      broadcasterName: 'Official Broadcaster',
      videoType: 'live',
      watchUrl: 'https://broadcaster.example/live/123',
      embedAuthorized: false,
      regions: ['in'],
      subscriptionRequired: true,
    });
    expect(validExternal.success).toBe(true);
    if (validExternal.success) {
      expect(validExternal.data.regions).toEqual(['IN']);
    }

    // Must reject embedUrl when embedAuthorized is false
    expect(
      createMatchVideoSchema.safeParse({
        broadcasterName: 'Official Broadcaster',
        videoType: 'live',
        watchUrl: 'https://broadcaster.example/live/123',
        embedUrl: 'https://broadcaster.example/embed/123',
        embedAuthorized: false,
        regions: ['IN'],
      }).success
    ).toBe(false);

    // Must require embedUrl when embedAuthorized is true
    expect(
      createMatchVideoSchema.safeParse({
        broadcasterName: 'Official Broadcaster',
        videoType: 'live',
        watchUrl: 'https://broadcaster.example/live/123',
        embedAuthorized: true,
        regions: ['IN'],
      }).success
    ).toBe(false);

    // Must reject http:// URLs
    expect(
      createMatchVideoSchema.safeParse({
        broadcasterName: 'Official Broadcaster',
        videoType: 'highlights',
        watchUrl: 'http://broadcaster.example/highlights/123',
        embedAuthorized: false,
        regions: ['GLOBAL'],
      }).success
    ).toBe(false);
  });

  it('strips embedUrl in toMatchVideoDTO if not authorized or not https', () => {
    const dto1 = toMatchVideoDTO({
      _id: 'v1',
      matchId: 'real-1',
      broadcasterName: 'Broadcaster',
      videoType: 'live',
      watchUrl: 'https://broadcaster.example/watch',
      embedUrl: 'https://broadcaster.example/embed',
      embedAuthorized: false,
      regions: ['in'],
      subscriptionRequired: false,
      verified: true,
      verifiedAt: new Date(),
      source: 'admin_verified',
    });
    expect(dto1.embedUrl).toBeNull();
    expect(dto1.embedAuthorized).toBe(false);
    expect(dto1.regions).toEqual(['IN']);

    const dto2 = toMatchVideoDTO({
      _id: 'v2',
      matchId: 'real-1',
      broadcasterName: 'Broadcaster',
      videoType: 'live',
      watchUrl: 'https://broadcaster.example/watch',
      embedUrl: 'http://insecure.example/embed',
      embedAuthorized: true,
      regions: ['GLOBAL'],
      subscriptionRequired: false,
      verified: true,
      verifiedAt: new Date(),
      source: 'admin_verified',
    });
    expect(dto2.embedUrl).toBeNull();
    expect(dto2.embedAuthorized).toBe(false);
  });
});
