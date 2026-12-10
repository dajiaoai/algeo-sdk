import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMBED_ERROR_CODES, EmbeddedEditor } from '../dist/algeo-sdk.esm.js';

test('offline HTML export returns the iframe file and rejects legacy iframes immediately', async (t) => {
  const origin = 'https://example.com';
  const file = {
    blob: new Blob(['<!doctype html>'], { type: 'text/html' }),
    fileName: 'project.html',
    warnings: [{ type: 'image', assetId: 'photo', status: 'restricted' }],
  };
  const requests = [];
  let receive;
  const dispatch = (data) => receive({ source: frameWindow, origin, data });
  const frameWindow = {
    postMessage(request) {
      if (!request.requestId) return;
      requests.push(request);
      dispatch({
        type: 'response',
        requestId: request.requestId,
        success: true,
        result: structuredClone(file),
      });
    },
  };
  globalThis.window = {
    location: { href: origin },
    addEventListener: (_type, listener) => { receive = listener; },
    removeEventListener: () => { receive = undefined; },
  };
  globalThis.document = {
    createElement: () => ({
      contentWindow: frameWindow,
      style: {},
      addEventListener() {},
    }),
  };
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
  });
  const setTimeout = globalThis.setTimeout;
  t.mock.method(globalThis, 'setTimeout', (...args) => setTimeout(...args).unref());

  const createEditor = async (capabilities) => {
    const editor = new EmbeddedEditor({ appendChild() {} });
    const initialized = editor.init({ baseUrl: origin, auth: { appId: 'test' } });
    dispatch({ type: 'ready', version: '1.0', capabilities });
    await initialized;
    return editor;
  };

  const editor = await createEditor({
    exportOfflineHtml: true,
    exportOfflineHtmlUi: true,
    exportOfflineHtmlFileName: true,
  });
  const exported = await editor.document.exportOfflineHtml();
  assert.equal(exported.blob.type, file.blob.type);
  assert.equal(await exported.blob.text(), await file.blob.text());
  assert.equal(exported.fileName, file.fileName);
  assert.deepEqual(exported.warnings, file.warnings);
  assert.equal(requests[0].type, 'exportOfflineHtml');
  assert.equal(requests[0].ui, undefined);
  const ui = { logo: false, pencilToolbar: false, zoomControl: false };
  await editor.document.exportOfflineHtml({ ui });
  assert.deepEqual(requests[1].ui, ui);
  const fileName = 'Custom lesson.html';
  await editor.document.exportOfflineHtml({ fileName, ui });
  assert.equal(requests[2].fileName, fileName);
  assert.deepEqual(requests[2].ui, ui);
  await editor.destroy();
  await assert.rejects(editor.document.exportOfflineHtml(), {
    code: EMBED_ERROR_CODES.DESTROYED,
  });

  const oldEditor = await createEditor({ exportOfflineHtml: true });
  await oldEditor.document.exportOfflineHtml();
  await assert.rejects(oldEditor.document.exportOfflineHtml({ ui }), {
    code: EMBED_ERROR_CODES.UNKNOWN_METHOD,
  });
  await assert.rejects(oldEditor.document.exportOfflineHtml({ fileName }), {
    code: EMBED_ERROR_CODES.UNKNOWN_METHOD,
  });
  assert.equal(requests.length, 4);
  await oldEditor.destroy();

  const legacyEditor = await createEditor(undefined);
  await assert.rejects(legacyEditor.document.exportOfflineHtml(), {
    code: EMBED_ERROR_CODES.UNKNOWN_METHOD,
  });
  assert.equal(requests.length, 4);
  await legacyEditor.destroy();
});
