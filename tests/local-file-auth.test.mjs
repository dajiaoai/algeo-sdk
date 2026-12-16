import assert from 'node:assert/strict';
import { test } from 'node:test';
import { create } from '../dist/algeo-sdk.esm.js';

test('a file host with an app ID can load a presentation and initialize an editor', async (t) => {
  const baseUrl = 'https://example.com';
  const auth = { appId: 'example-app' };
  const content = { slides: [] };
  const messages = [];
  let receive;
  const dispatch = (data) => receive({ source: frameWindow, origin: baseUrl, data });
  const frameWindow = {
    postMessage(message) {
      messages.push(message);
      if (!message.requestId || message.type === 'localFileHostConfirmed') return;
      dispatch({
        type: 'response',
        requestId: message.requestId,
        success: true,
        result: { content },
      });
    },
  };
  const iframe = {
    contentWindow: frameWindow,
    style: {},
    addEventListener() {},
  };
  const container = {
    appendChild({ src }) {
      queueMicrotask(() => {
        if (new URL(src).searchParams.has('localFile')) {
          dispatch({ type: 'localFileHostCheck', requestId: 'host-check' });
        }
        dispatch({ type: 'ready', version: '1.0' });
      });
    },
  };
  globalThis.window = {
    location: new URL('file:///lesson.html'),
    addEventListener: (_type, listener) => { receive = listener; },
    removeEventListener: () => { receive = undefined; },
  };
  globalThis.document = { createElement: () => iframe };
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
  });
  const fetch = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true,
    json: async () => ({ matched: true }),
  }));
  const setTimeout = globalThis.setTimeout;
  t.mock.method(globalThis, 'setTimeout', (...args) => setTimeout(...args).unref());

  const presentation = await create(container, {
    mode: 'presentation',
    baseUrl,
    presentation: { auth },
  });
  assert.equal(iframe.src, `${baseUrl}/embed/present/local`);
  await presentation.loadFile(content);
  assert.ok(messages.some((message) => message.type === 'loadContent'));
  assert.equal(fetch.mock.callCount(), 0);
  await presentation.destroy();

  const editor = await create(container, { mode: 'editor', baseUrl, editor: { auth } });
  assert.equal(iframe.src, `${baseUrl}/embed/edit/local?localFile=1`);
  assert.ok(messages.some((message) => message.type === 'localFileHostConfirmed'
    && message.requestId === 'host-check'));
  await editor.destroy();

  window.location = new URL('http://localhost:8080/');
  const loopback = await create(container, {
    mode: 'presentation',
    baseUrl,
    presentation: { auth },
  });
  assert.equal(iframe.src, `${baseUrl}/embed/present/example-app`);
  await loopback.loadFile(content);
  assert.equal(fetch.mock.callCount(), 1);
  const whitelistUrl = new URL(fetch.mock.calls[0].arguments[0]);
  assert.equal(whitelistUrl.searchParams.get('appId'), auth.appId);
  assert.equal(whitelistUrl.searchParams.get('host'), 'localhost');
  await loopback.destroy();
});
