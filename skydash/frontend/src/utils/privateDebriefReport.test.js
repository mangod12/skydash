import { describe, it, expect } from 'vitest';
import { readPrivateDebrief } from './privateDebriefReport';

describe('readPrivateDebrief', () => {
  it.each([undefined, '', 'log', 'CASE', 'zip'])('rejects unsupported kind %j before reading anything', async (kind) => {
    await expect(readPrivateDebrief(kind, '{}')).rejects.toThrow('Explicit supported original kind required.');
  });
});
