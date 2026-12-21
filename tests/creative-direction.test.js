const test = require('node:test');
const assert = require('node:assert/strict');

function invoke(handler, req) {
  return new Promise((resolve, reject) => {
    const res = { statusCode: 200, headers: {}, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; resolve(this); return this; } };
    Promise.resolve(handler(req, res)).catch(reject);
  });
}

test('video planning preserves a valid creative direction in demo mode', async () => {
  const handler = require('../api/generate');
  const res = await invoke(handler, {
    method: 'POST',
    body: { topic: 'A history of space exploration', detailLevel: 'standard', format: 'short', voice: 'Narrator', mediaSource: 'Stock', creativeDirection: 'documentary' }
  });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.creativeDirection, 'documentary');
});

test('video planning rejects unsupported creative directions', async () => {
  const handler = require('../api/generate');
  const res = await invoke(handler, {
    method: 'POST',
    body: { topic: 'A topic', detailLevel: 'standard', format: 'short', voice: 'Narrator', mediaSource: 'Stock', creativeDirection: 'unknown' }
  });
  assert.equal(res.statusCode, 400);
});
