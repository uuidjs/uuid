import * as assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import parse from '../parse.js';
import v1ToV6 from '../v1ToV6.js';
import v6 from '../v6.js';
import v6ToV1 from '../v6ToV1.js';

describe('v6', () => {
  const V1_ID = 'f1207660-21d2-11ef-8c4f-419efbd44d48';
  const V6_ID = '1ef21d2f-1207-6660-8c4f-419efbd44d48';

  const fullOptions = {
    msecs: 0x133b891f705,
    nsecs: 0x1538,
    clockseq: 0x385c,
    node: Uint8Array.of(0x61, 0xcd, 0x3c, 0xbb, 0x32, 0x10),
  };

  // A timestamp in the far future, so that stubbing Date.now() with it always
  // moves the internal state's clock forward
  const FUTURE_MSECS = new Date('2100-01-01T00:00:00Z').getTime();

  const EXPECTED_BYTES = Uint8Array.of(
    0x1e,
    0x11,
    0x22,
    0xbd,
    0x94,
    0x28,
    0x68,
    0x88,
    0xb8,
    0x5c,
    0x61,
    0xcd,
    0x3c,
    0xbb,
    0x32,
    0x10,
  );

  test('default behavior', () => {
    // Verify explicit options produce expected id
    const id = v6();
    assert.ok(
      /[0-9a-f]{8}-[0-9a-f]{4}-6[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/.test(
        id,
      ),

      'id is valid v6 UUID',
    );
  });

  test('default behavior (binary type)', () => {
    const buffer = new Uint8Array(16);
    const result = v6(fullOptions, buffer);
    assert.deepEqual(buffer, EXPECTED_BYTES);
    assert.strictEqual(buffer, result);
  });

  test('all options', () => {
    // Verify explicit options produce expected id
    const id = v6(fullOptions);
    assert.equal(id, '1e1122bd-9428-6888-b85c-61cd3cbb3210');
  });

  test('sort by creation time', () => {
    // Verify ids sort by creation time
    const ids = [];
    for (let i = 0; i < 5; i++) {
      ids.push(v6({ msecs: i * 1000 }));
    }
    assert.deepEqual(ids, ids.slice().sort());
  });

  test('sort by creation time (time_low overflow)', () => {
    // The timestamp is assembled from a low and a high half, and `nsecs` can
    // carry from one into the other.  See "v1 sort order (time_low overflow)".
    const msecs = 1321645585614;
    const ids = [4382, 4383, 4384, 4385].map((nsecs) => v6({ msecs, nsecs }));
    assert.deepEqual(ids, ids.slice().sort());
  });

  test('creating at array offset', () => {
    const buffer = new Uint8Array(32);
    v6(fullOptions, buffer, 0);
    v6(fullOptions, buffer, 16);

    const expectedBuf = new Uint8Array(32);
    expectedBuf.set(EXPECTED_BYTES, 0);
    expectedBuf.set(EXPECTED_BYTES, 16);

    assert.deepEqual(buffer, expectedBuf);
  });

  test('throws RangeError for out-of-range indexes', () => {
    const buf15 = new Uint8Array(15);
    const buf30 = new Uint8Array(30);
    assert.throws(() => v6({}, buf15), RangeError);
    assert.throws(() => v6({}, buf30, -1), RangeError);
    assert.throws(() => v6({}, buf30, 15), RangeError);
  });

  test('random node has multicast bit set', () => {
    // https://www.rfc-editor.org/rfc/rfc9562.html#section-6.10-3
    for (let i = 0; i < 100; i++) {
      assert.ok(parse(v6())[10] & 0x01, 'v6() node multicast bit');
      assert.ok(
        parse(v6({ msecs: fullOptions.msecs }))[10] & 0x01,
        'v6({msecs}) node multicast bit',
      );
    }
  });

  test('empty options do not use the internal state', () => {
    // With `options` given, the internal state is not used (see "options
    // handling" in README_js.md), even when the options object is empty, so the
    // timestamp must not advance between calls in the same millisecond.
    const now = Date.now;
    Date.now = () => FUTURE_MSECS;
    try {
      const timestamp = (id: string) => parse(id).slice(0, 8);

      // Reference: an explicit timestamp is used as-is
      const expected = timestamp(v6({ msecs: FUTURE_MSECS }));

      assert.deepEqual(timestamp(v6({})), expected);
      assert.deepEqual(
        timestamp(v6({})),
        expected,
        'v6({}) used the internal state',
      );
    } finally {
      Date.now = now;
    }
  });

  test('no options uses the internal state', () => {
    // Without `options` the internal state is utilized to improve UUID
    // uniqueness, so the timestamp advances between calls in the same
    // millisecond.
    const now = Date.now;
    Date.now = () => FUTURE_MSECS;
    try {
      const timestamp = (id: string) => parse(id).slice(0, 8);
      assert.notDeepEqual(timestamp(v6()), timestamp(v6()));
    } finally {
      Date.now = now;
    }
  });

  test('v1 -> v6 conversion', () => {
    const id = v1ToV6(V1_ID);
    assert.equal(id, V6_ID);
  });

  test('v6 -> v1 conversion', () => {
    const id = v6ToV1(V6_ID);
    assert.equal(id, V1_ID);
  });
});
