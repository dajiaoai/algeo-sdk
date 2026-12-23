import assert from 'node:assert/strict';
import { test } from 'node:test';
import { create } from '../dist/algeo-sdk.esm.js';

test('local hosts take priority in both modes and remote hosts require credentials', async (t) => {
  const baseUrl = 'https://example.com';
  const auth = { appId: 'example-app' };
  const content = { slides: [] };
  const messages = [];
  let receive;
  let initialMessage = { type: 'ready', version: '1.0' };
  const dispatch = (data) => receive({ source: frameWindow, origin: baseUrl, data });
  const frameWindow = {
    postMessage(message) {
      messages.push(message);
      if (!message.requestId || message.type.endsWith('HostConfirmed')) return;
      if (message.type === 'seekReveal' && message.target === '2..5') {
        dispatch({
          type: 'response',
          requestId: message.requestId,
          success: false,
          error: { code: 'INVALID_REVEAL_ID', message: 'Invalid Reveal ID' },
        });
        return;
      }
      const results = {
        sourceEdit: iframe.src.includes('/embed/edit/') ? {
          value: { success: true },
          state: { slideCount: 2, currentSlideIndex: 1, historyCount: 1, historyCurrentIndex: 0 },
        } : { content },
        nextStep: { applied: true },
        previousStep: { applied: false },
        seekReveal: { applied: true },
      };
      dispatch({
        type: 'response',
        requestId: message.requestId,
        success: true,
        result: results[message.type] ?? { content },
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
        if (new URL(src).searchParams.has('localLoopback')) {
          dispatch({ type: 'localLoopbackHostCheck', requestId: 'host-check' });
        }
        dispatch(initialMessage);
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

  const open = (presentation) => create(container, { mode: 'presentation', baseUrl, presentation });
  for (const host of ['file:///lesson.html', 'http://localhost:8080/', 'https://127.0.0.1:8888/']) {
    window.location = new URL(host);
    const file = host.startsWith('file:');
    for (const credentials of [{}, { auth }]) {
      const start = messages.length;
      const presentation = await open({ ...credentials, ui: { logo: false } });
      await presentation.loadFile(content);
      await presentation.mode.setUiConfig({ logo: true });
      await presentation.repl('help');
      for (const operation of ['open', 'compile', 'query', 'render', 'build']) {
        const input = { workspaceId: 'test', page: 1 };
        assert.deepEqual(await presentation.source[operation](input), { content });
        const message = messages.at(-1);
        assert.equal(message.type, 'sourceEdit');
        assert.equal(message.operation, operation);
        assert.deepEqual(message.input, operation === 'open' ? { content: input } : input);
      }
      assert.ok(messages.slice(start).some(m => m.type === 'loadContent'));
      if (file) assert.ok(messages.slice(start).some(m => m.type === 'localFileHostConfirmed'));
      await presentation.destroy();

      const beforeEditor = messages.length;
      const editor = await create(container, { mode: 'editor', baseUrl, editor: credentials });
      const flag = file ? 'localFile' : 'localLoopback';
      assert.equal(iframe.src, `${baseUrl}/embed/edit/${credentials.auth?.appId ?? 'local'}?${flag}=1`);
      assert.ok(messages.slice(beforeEditor).some(m => m.type === flag + 'HostConfirmed'));
      assert.deepEqual(await editor.source.build({ workspaceId: 'w', pages: [] }), { success: true });
      assert.equal(editor.history.getCount(), 1);
      assert.equal(editor.history.canUndo(), true);
      assert.equal(editor.slides.getCount(), 2);
      await editor.destroy();
      assert.equal(fetch.mock.callCount(), 0);
    }
  }

  window.location = new URL('http://localhost:8080/');
  const loopback = await create(container, {
    mode: 'presentation',
    baseUrl,
    presentation: { auth },
  });
  assert.equal(iframe.src, `${baseUrl}/embed/present/example-app`);

  await t.test('presentation playback forwards options and handles iframe responses', async () => {
    const start = messages.length;
    assert.deepEqual(await loopback.previousStep(), { applied: false });
    assert.equal(fetch.mock.callCount(), 0);
    assert.deepEqual(await loopback.nextStep(), { applied: true });
    assert.deepEqual(await loopback.nextStep({ skipAnimation: true }), { applied: true });
    for (const target of ['start', 'end', '2.5']) {
      assert.deepEqual(await loopback.seekReveal(target), { applied: true });
    }
    await assert.rejects(loopback.seekReveal('2..5'), { code: 'INVALID_REVEAL_ID' });
    assert.deepEqual(messages.slice(start).map(({ requestId, ...message }) => message), [
      { type: 'previousStep' },
      { type: 'nextStep', skipAnimation: undefined },
      { type: 'nextStep', skipAnimation: true },
      { type: 'seekReveal', target: 'start' },
      { type: 'seekReveal', target: 'end' },
      { type: 'seekReveal', target: '2.5' },
      { type: 'seekReveal', target: '2..5' },
    ]);
  });

  await loopback.destroy();

  window.location = new URL('https://lesson.example/');
  await assert.rejects(create(container, { mode: 'editor', baseUrl, editor: {} }),
    { code: 'EMBED_MISSING_APP_ID' });
  const online = await open({ auth });
  await online.loadFile(content);
  assert.equal(fetch.mock.callCount(), 1);
  const whitelistUrl = new URL(fetch.mock.calls[0].arguments[0]);
  assert.equal(whitelistUrl.searchParams.get('appId'), auth.appId);
  assert.equal(whitelistUrl.searchParams.get('host'), 'lesson.example');
  await online.destroy();
  const shareId = 'lesson';
  initialMessage = { type: 'ready', version: '1.0', loadedShareId: shareId };
  const board = await open({ shareId });
  assert.equal(iframe.src, `${baseUrl}/embed/present/public/lesson`);
  await board.repl('source edit');
  assert.equal(messages.at(-1).type, 'repl');
  await board.destroy();
  assert.equal(fetch.mock.callCount(), 1);
  const both = await open({ auth, shareId });
  await both.loadFile(content);
  assert.equal(fetch.mock.callCount(), 2);
  await both.destroy();

  fetch.mock.mockImplementation(async () => ({ ok: true, json: async () => ({ matched: false }) }));
  const denied = await open({ auth, shareId });
  await assert.rejects(denied.repl('source edit'), { code: 'EMBED_BAD_REQUEST' });
  await denied.destroy();
  await assert.rejects(open({ auth, shareId, ui: { logo: false } }), { code: 'EMBED_BAD_REQUEST' });
  initialMessage = { type: 'presentationShareFailed', shareId, message: 'expired' };
  await assert.rejects(open({ shareId }), {
    code: 'EMBED_LOAD_SHARE_FAILED', message: 'expired',
  });
  initialMessage = { type: 'ready', version: '1.0' };
  await assert.rejects(open({ shareId }), { code: 'EMBED_LOAD_SHARE_FAILED' });
  for (const host of ['https://lesson.example/', 'http://localhost.example/', 'http://127.0.0.2/', 'http://[::1]/']) {
    window.location = new URL(host);
    const start = messages.length;
    const blank = await open({});
    assert.equal(iframe.src, `${baseUrl}/embed/present/public`);
    blank.resize();
    await assert.rejects(blank.mode.setUiConfig({ logo: false }), { code: 'EMBED_MISSING_APP_ID' });
    await assert.rejects(blank.repl('source edit'), { code: 'EMBED_MISSING_APP_ID' });
    await assert.rejects(blank.loadShareById(shareId), { code: 'EMBED_MISSING_APP_ID' });
    assert.equal(messages.length, start);
    await blank.destroy();
  }
});
