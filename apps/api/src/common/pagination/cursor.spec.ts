import { DEFAULT_LIMIT, decodeCursor, encodeCursor } from './cursor';

describe('keyset cursor', () => {
  const position = {
    startsAt: '2027-01-15T12:00:00.000Z',
    id: '3f2b8c1e-5d4a-4f6b-9a7e-1c2d3e4f5a6b',
  };

  it('round-trips a position as an opaque URL-safe string', () => {
    const cursor = encodeCursor(position);
    expect(cursor).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(cursor).not.toContain(position.id);
    expect(decodeCursor(cursor)).toEqual(position);
  });

  it.each([
    ['not base64 json', '%%%'],
    ['json without fields', Buffer.from('{}').toString('base64url')],
    ['bad date', Buffer.from(JSON.stringify({ s: 'nope', i: position.id })).toString('base64url')],
    ['bad id', Buffer.from(JSON.stringify({ s: position.startsAt, i: 'x' })).toString('base64url')],
    ['array', Buffer.from('[1,2]').toString('base64url')],
  ])('rejects a malformed cursor (%s) with 400 VALIDATION_ERROR', (_label, cursor) => {
    expect(() => decodeCursor(cursor)).toThrow(
      expect.objectContaining({
        status: 400,
        response: expect.objectContaining({ code: 'VALIDATION_ERROR' }),
      }),
    );
  });

  it('defaults the page size to 20', () => {
    expect(DEFAULT_LIMIT).toBe(20);
  });
});
