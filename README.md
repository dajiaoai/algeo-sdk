# Algeo SDK

大角几何内嵌画板 SDK，支持在任意网页中嵌入几何画板，通过 postMessage 与内嵌页通信。

当前版本：**2.18.1**。版本变更与升级注意事项见 [GitHub Release](https://github.com/dajiaoai/algeo-sdk/releases)。

## 交流与支持

欢迎扫描下方二维码加入微信群，与我们交流 SDK 接入问题、使用反馈和功能建议。

![扫码加入大角几何微信群](./assets/wechat-community-banner.jpg)

## 安装

### npm

```bash
# 安装最新版本
npm install @dajiaoai/algeo-sdk
```

### CDN

**unpkg**：

```html
<script src="https://unpkg.com/@dajiaoai/algeo-sdk@latest/dist/algeo-sdk.umd.min.js"></script>
```

**jsDelivr**：

```html
<script src="https://cdn.jsdelivr.net/npm/@dajiaoai/algeo-sdk@latest/dist/algeo-sdk.umd.min.js"></script>
```

## 使用方式

### 本地使用

宿主为 `file://`、`localhost` 或 `127.0.0.1` 时，演示和编辑模式都可以省略 `auth` 和 `shareId`。

```javascript
const presentation = await createPresentation(container, { shareId: '33TA3484' });
const editor = await createEditor(container);
```

### 方式一：演示模式

```javascript
import { createPresentation } from '@dajiaoai/algeo-sdk';

const container = document.getElementById('algeo-container');
const presentation = await createPresentation(container, {
  auth: { appId: 'YTVJDQZR' },
  shareId: '33TA3484',
  ui: {
    logo: false,
  },
});

presentation.on('ready', (event) => {
  console.log('演示模式已就绪', event.version);
});

presentation.loadShareById('33TA3484').then(() => console.log('加载成功'));
presentation
  .getSlideCount()
  .then(({ count }) => console.log('画板数量:', count));
presentation.switchSlide(1).then(() => console.log('切换画板'));
presentation.mode
  .setMasterTemplate(masterTemplateContent)
  .then(() => console.log('母版风格已更新'));

// 销毁
// presentation.destroy();
```

### 方式二：直接 iframe（无 SDK）

直接在 iframe 的 `src` 中指定分享 ID，无需引入 SDK：

```html
<iframe
  id="algeo-embed"
  src="https://dajiaoai.com/embed/present/YOUR_APP_ID/33TA3484"
  allow="fullscreen"
  referrerpolicy="origin"
></iframe>
```

如需动态加载、切换画板等能力，请使用方式一（SDK）。详见 [API](#API)。

> **全屏支持**：建议在 iframe 上添加 `allow="fullscreen"`，以便内嵌画板使用全屏功能。SDK 方式创建的 iframe 已自动包含此属性。

> **Referrer 透传**：SDK 方式创建的 iframe 会自动设置 `referrerpolicy="origin"`，便于内嵌页稳定获取宿主域名信息；若使用直接 iframe 方式，建议手动补上该属性。

### 方式三：编辑模式

```javascript
import { createEditor } from '@dajiaoai/algeo-sdk';

const editor = await createEditor(document.getElementById('editor-root'), {
  auth: {
    appId: 'xxxx',
  },
  initialContent,
  ui: {
    navbar: true,
    slidePanel: true,
    toolboxPanel: true,
    algebraPanel: false,
    docPanel: false,
    helpEntry: false,
    aiChatPanel: true,
  },
});

editor.on('ready', (event) => {
  console.log('iframe 已完成初始化', event);
});

editor.on('contentChange', (event) => {
  console.log('用户编辑后返回完整内容', event.content);
});

editor.on('slideChange', (event) => {
  console.log('用户切换后的最新画板索引', event.index);
});

await editor.mode.setMasterTemplate(masterTemplateContent);

editor.on('save', async (event) => {
  if (event.stage === 'request') {
    const response = await fetch('/api/geometry-doc/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: event.content,
      }),
    });

    if (!response.ok) {
      return {
        status: 'error',
        message: '保存失败',
      };
    }

    return {
      status: 'success',
    };
  }

  console.log('用户点击保存按钮且宿主返回成功后的完整内容', event.content);
});

editor.on('aiRequest', async ({ payload, signal }) => {
  // 接入方自行进行后端鉴权
  const response = await fetch('/api/xxxx', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok || !response.body) {
    throw new Error(`AI 请求失败：${response.status}`);
  }

  await editor.ai.consumeStream({
    stream: response.body,
    signal,
  });
});

editor.on('aiCancel', ({ runId, reason }) => {
  console.log('用户取消 AI 生成', runId, reason);
});

await editor.ai.setDraft({
  text: '请根据这张图生成一道几何题',
  images: ['https://example.com/figure.png'],
  openPanel: true,
  focus: true,
});

await editor.ai.clearDraft();
```

编辑器内嵌页点击保存按钮时，会触发 `editor.on('save', listener)` 的请求阶段监听器。只有宿主返回 `{ status: 'success' }` 后，iframe 才会展示成功态，并向外触发 `save` 的成功阶段事件。

开启 `ui.aiChatPanel` 后，iframe 内的 AI 对话请求会通过 `editor.on('aiRequest', listener)` 交给宿主处理。宿主完成登录、权限、额度等业务校验后，将后端返回的大角几何标准 SSE 流传给 `editor.ai.consumeStream()` 即可。

如需通过统一入口分发模式，也可以使用 `create`：

```javascript
import { create } from '@dajiaoai/algeo-sdk';

const editor = await create(document.getElementById('editor-root'), {
  mode: 'editor',
  editor: {
    auth: { appId: 'xxxx' },
    initialContent,
  },
});
```

### 接入自有资源库

编辑模式支持由宿主提供只读图片资源库。图片仍由接入方存储和鉴权，SDK 只在内嵌页需要数据时调用 `query`：

```typescript
const editor = await createEditor(document.getElementById('editor-root'), {
  auth: { appId: 'xxxx' },
  resourceLibrary: {
    query: async (params, { signal }) => {
      const response = await fetch(
        `/api/material/list?page=${params.page}&pageSize=${params.pageSize}`,
        { signal },
      );
      if (!response.ok) throw new Error('资源库请求失败');

      const data = await response.json();
      return {
        items: data.items,
        pageInfo: {
          page: params.page,
          pageSize: params.pageSize,
          hasNext: data.hasNext,
          total: data.total,
        },
      };
    },
  },
});
```

`query` 返回的资源必须具有非空且不重复的 `id`、非空 `name`、`image/*` MIME 类型和完整 HTTP(S) URL。`width`、`height`、`size` 如提供，必须是正整数。搜索条件变化、面板关闭或 SDK 销毁时，请求可能通过 `signal` 被取消。

### 接入自有系统母版列表

编辑模式支持系统母版列表、预览和应用。母版面板默认关闭，设置 `ui.masterTemplatePanel: true` 开启面板，并通过 `masterTemplates.listSystem` 提供列表数据。

```typescript
const editor = await sdk.createEditor(document.getElementById('editor')!, {
  auth: { appId: 'your-app-id' },
  ui: { masterTemplatePanel: true },
  masterTemplates: {
    listSystem: async () => myApi.listSystemTemplates(),
  },
});
```

配置 `listSystem` 后显示「系统母版」Tab。未配置该回调时，面板显示「未配置母版数据源」。

`listSystem` 返回 `Promise<MasterTemplateItem[]>`，每项包含 `id: string`、`name: string`、`content: string`，以及可选的 `created_at: string`、`edited_at: string | null`。列表内 ID 必须唯一。`content` 为完整的母版 JSON 字符串，可来自宿主接口或本地数据。宿主负责认证与业务校验；回调抛出的错误消息会展示在编辑器中，请求超过 60 秒视为超时。

## API

### 常量

#### `VERSION`

SDK 版本号字符串，构建时注入，可用于运行时校验：

```javascript
import { VERSION } from '@dajiaoai/algeo-sdk';
console.log('Algeo SDK version:', VERSION);
```

---

### 入口函数

#### `create(container, options): Promise<EmbeddedEditor | EmbeddedPresentation>`

统一入口，按 `mode` 分发到具体实例：

- `mode: 'editor'` -> `EmbeddedEditor`
- `mode: 'presentation'` -> `EmbeddedPresentation`

#### `createEditor(container, options): Promise<EmbeddedEditor>`

编辑模式快捷入口。该函数负责真正创建并初始化 `EmbeddedEditor`。

该快捷入口不暴露 `baseUrl` 配置。如需自定义宿主地址，请使用统一入口 `create(container, { mode: 'editor', baseUrl, editor: options })`。

```javascript
create(container, {
  mode: 'editor',
  baseUrl: 'https://your-host.example',
  editor: options,
});
```

#### `createPresentation(container, options): Promise<EmbeddedPresentation>`

演示模式快捷入口。该函数负责真正创建并初始化 `EmbeddedPresentation`。

`createPresentation` 初始化时会加载画板。首次调用 `switchSlide` 等需要授权的方法时，SDK 才校验应用和宿主主机名。校验失败时，该方法返回错误。

```javascript
create(container, {
  mode: 'presentation',
  baseUrl: 'https://your-host.example',
  presentation: options,
});
```

#### `create(container, options)`

异步创建并初始化具体实例。在 iframe 加载完成并收到 ready 消息后 resolve；若 30 秒内未收到 ready，则会以 `TIMEOUT` 错误 reject。

| 参数        | 类型                 | 说明                    |
| ----------- | -------------------- | ----------------------- |
| `container` | `HTMLElement`        | 挂载 iframe 的 DOM 容器 |
| `options`   | `AlgeoCreateOptions` | 创建配置                |

**AlgeoCreateOptions：**

```typescript
type AlgeoCreateOptions =
  | {
      baseUrl?: string;
      mode: 'editor';
      editor: AlgeoEditorCreateOptions;
    }
  | {
      baseUrl?: string;
      mode: 'presentation';
      presentation: AlgeoPresentationCreateOptions;
    };
```

**AlgeoEditorCreateOptions：**

| 属性             | 类型                           | 默认值 | 说明                                                   |
| ---------------- | ------------------------------ | ------ | ------------------------------------------------------ |
| `auth`           | `{ appId: string }`            | -      | 编辑模式鉴权参数，其中 `appId` 会参与默认路由生成      |
| `shareId`        | `string`                       | `''`   | 编辑模式初始分享 ID，会映射到 `/embed/edit/:appId/:id` |
| `initialContent` | `FileContentInput`               | -      | 初始化后加载的文件内容，由几何画板业务判断版本并迁移       |
| `initialMode`     | `'2d' \| '3d'`                | `'2d'` | 空白画板模式，仅在没有初始内容或分享文件时生效          |
| `ui`             | `Partial<AlgeoEditorUiConfig>` | -      | 编辑器 UI 开关配置                                     |
| `masterTemplates` | `MasterTemplateCallbacks` | - | 只读系统母版列表回调 |
| `fonts`          | `AlgeoFontConfig`              | -      | 字体资源、字体选择器列表及默认字体配置                 |

初始化优先级：`initialContent` > `shareId` > 指定 `initialMode` 的空画板。提供 `initialContent` 时不会请求分享文件；加载已有内容时保留内容中的画板模式。

**AlgeoEditorUiConfig：**

| 属性           | 类型      | 默认值  | 说明                 |
| -------------- | --------- | ------- | -------------------- |
| `navbar`       | `boolean` | -       | 是否展示顶部导航栏   |
| `slidePanel`   | `boolean` | -       | 是否展示画板列表     |
| `toolboxPanel` | `boolean` | -       | 是否展示工具栏       |
| `algebraPanel` | `boolean` | -       | 是否展示代数面板     |
| `masterTemplatePanel` | `boolean` | `false` | 是否展示母版面板，需显式开启 |
| `docPanel`     | `boolean` | -       | 是否展示文档面板     |
| `helpEntry`    | `boolean` | -       | 是否展示帮助入口     |
| `aiChatPanel`  | `boolean` | `false` | 是否展示 AI 对话面板 |

**AlgeoPresentationCreateOptions：**

| 属性      | 类型                                 | 默认值 | 说明                                                      |
| --------- | ------------------------------------ | ------ | --------------------------------------------------------- |
| `auth`    | `{ appId: string }`                  | -      | 演示模式鉴权参数，`appId` 用于路由及白名单校验            |
| `shareId` | `string`                             | `''`   | 演示模式初始分享 ID，会映射到 `/embed/present/:appId/:id` |
| `ui`      | `Partial<AlgeoPresentationUiConfig>` | -      | 演示模式 UI 配置                                          |
| `fonts`   | `AlgeoFontConfig`                    | -      | 字体资源及默认字体配置                                    |

**AlgeoPresentationUiConfig：**

| 属性            | 类型      | 默认值 | 说明               |
| --------------- | --------- | ------ | ------------------ |
| `logo`          | `boolean` | `true` | 是否展示 logo      |
| `slidePanel`    | `boolean` | `true` | 是否展示画板管理器 |
| `pencilToolbar` | `boolean` | `true` | 是否展示教具栏     |
| `zoomControl`   | `boolean` | `true` | 是否展示缩放栏     |

**AlgeoFontConfig：**

编辑和演示模式使用同一套字体协议。SDK 在 iframe ready 后、其他初始化操作前发送字体配置。通常使用 URL 加载字体；字体 URL 无法满足跨域要求时，可以传入 base64。

```typescript
interface AlgeoFontConfig {
  resources?: AlgeoFontResource[];
  catalog?: AlgeoFontOption[];
  defaultFont?: string;
}

interface AlgeoFontResource {
  key: string;
  source:
    | { type: 'url'; url: string; format?: AlgeoFontFormat }
    | {
        type: 'base64';
        data: string;
        mimeType?: string;
        format?: AlgeoFontFormat;
      };
}

interface AlgeoFontOption {
  key: string;
  name: string;
  type?: 'custom' | 'system';
}
```

`key` 同时作为 FontFace family、CSS `font-family` 和文档字体标识。字重、字号、斜体等属于文档排版内容，不在字体配置中传递。

```javascript
const fonts = {
  resources: [
    {
      key: 'brand-sans',
      source: {
        type: 'url',
        url: 'https://cdn.example.com/brand-sans.woff2',
        format: 'woff2',
      },
    },
  ],
  catalog: [
    { key: 'brand-sans', name: '品牌字体' },
    { key: 'sans-serif', name: '系统非衬线字体', type: 'system' },
  ],
  defaultFont: 'brand-sans',
};
```

默认路径规则：

- `mode: 'presentation'` -> `/embed/present/:appId`，若传 `presentation.shareId` 则生成 `/embed/present/:appId/:id`
- `mode: 'editor'` -> `/embed/edit/:appId`，其中 `:appId` 来自 `editor.auth.appId`；若传 `editor.shareId` 则生成 `/embed/edit/:appId/:id`

**示例：**

```javascript
const presentation = await create(container, {
  mode: 'presentation',
  presentation: {
    auth: { appId: 'xxxx' },
    shareId: '33TA3484',
  },
});
```

---

### 类 `EmbeddedPresentation`

演示模式实例，保留当前已上线的 iframe 能力。

#### 实例属性（只读）

| 属性      | 类型                  | 说明                                 |
| --------- | --------------------- | ------------------------------------ |
| `ready`   | `boolean`             | 是否已就绪（收到 iframe ready 通知） |
| `version` | `string \| null`      | 内嵌页协议版本                       |
| `mode`    | `PresentationModeApi` | 演示模式展示控制能力                 |
| `source` | `SourceApi` | [画板源码编辑](#source-edit)，构建后返回工程 |

#### 事件订阅

##### `presentation.on(event, listener): () => void`

当前稳定提供以下事件：

| 事件名  | 说明              |
| ------- | ----------------- |
| `ready` | iframe 完成初始化 |

---

#### 实例方法

##### `presentation.mode`

| 方法                          | 说明             |
| ----------------------------- | ---------------- |
| `getUiConfig()`               | 获取当前 UI 配置 |
| `setUiConfig(config)`         | 更新 UI 配置     |
| `setMasterTemplate(template)` | 设置母版风格     |

##### `presentation.resize(): void`

主动通知内嵌页重新测量容器尺寸并重绘画布。

调用后会通过 `postMessage` 向 iframe 发送一条 `{ type: 'resize' }` 消息；内嵌页（如 studio-web 的 `embedBridge`）收到后会自行测量容器尺寸并同步重绘画布一帧，使画布采用恢复可见后的真实尺寸。

SDK 内部已通过 `ResizeObserver` 在容器从隐藏（`display:none`，尺寸为 0）变为可见时**自动触发一次** `resize`；当宿主以其它方式改变容器尺寸（如布局切换、面板展开）而未触发该场景时，可手动调用此方法强制刷新。

---

##### `presentation.loadShareById(id: string): Promise<LoadShareByIdResult>`

按分享 ID 加载内容。

| 参数 | 类型     | 说明                   |
| ---- | -------- | ---------------------- |
| `id` | `string` | 分享 ID，如 `33TA3484` |

**返回值：** `{ success: true }`

---

SDK 将文件内容原样传给主站。

##### `presentation.loadFile(content: FileContentInput): Promise<LoadFileResult>`

加载完整文件数据（覆盖式）。

| 参数      | 类型          | 说明         |
| --------- | ------------- | ------------ |
| `content` | `FileContentInput` | 传给主站进行版本判断、迁移和校验的文件内容对象 |

**返回值：** `{ success: true }`

---

##### `presentation.getSlideCount(): Promise<GetSlideCountResult>`

查询当前画板数量。

**返回值：** `{ count: number }`

---

##### `presentation.switchSlide(index: number): Promise<SwitchSlideResult>`

切换到指定索引的画板（索引从 0 开始）。

| 参数    | 类型     | 说明                   |
| ------- | -------- | ---------------------- |
| `index` | `number` | 画板索引，0 表示第一页 |

**返回值：** `{ success: true }`

---

##### 演示步控制

| 方法 | 行为 |
| ---- | ---- |
| `presentation.nextStep(options?: { skipAnimation?: boolean })` | 默认播放课件下一步的动画。传 `{ skipAnimation: true }` 直接应用该步的结束状态。当前画板的步骤全部完成后，再调用会进入下一张画板的起始状态。 |
| `presentation.previousStep()` | 回退一个课件步骤。当前画板处于起始状态时，回到上一张画板的结束状态。 |
| `presentation.seekReveal(target: string)` | 跳过动画，定位到当前画板的起始状态（`'start'`）、结束状态（`'end'`）或指定步骤编号对应的状态（如 `'2.5'`）。按编号定位时会应用截至该编号的所有步骤，即使当前画板没有这个编号。 |

三种方法均返回 `Promise<PresentationPlaybackResult>`，结果为 `{ applied: boolean }`。到达演示边界或操作被其他导航打断时，`applied` 可能为 `false`。调用需要支持这些指令的嵌入演示页，旧版页面可能导致请求超时。

```ts
await presentation.switchSlide(1);
const { applied } = await presentation.seekReveal('2.5');
```

可在 [动态课件播放控制示例](examples/21-reveal-playback.html) 中体验三种方法。

---

##### `editor.repl(command: string): Promise<ReplResult>`

执行 REPL 指令，返回 `{ output: string }`。修改支持撤销、重做，调用后自动同步画板和历史状态。

```ts
const { output } = await editor.repl('def A := Point(0,0)');
await editor.history.undo();
```

调用不触发 `contentChange` / `slideChange`，读取最新内容请用 `editor.document.getContent()`。执行失败时，已完成的修改不会自动回滚。

##### `presentation.repl(command: string): Promise<ReplResult>`

执行 REPL 指令，返回 `{ output: string }`。查询已有内容前，可通过 `loadShareById` 或 `loadFile` 加载画板。

```ts
const { output } = await presentation.repl('list');
```

两种模式均可通过 `repl('help')` 查看命令帮助，或参考 [REPL 指令实验室](examples/20-repl.html)。

---

### 类 `EmbeddedEditor`

编辑模式实例不再暴露一组扁平方法，而是拆成 capability units。

#### 实例属性（只读）

| 属性       | 类型          | 说明                                 |
| ---------- | ------------- | ------------------------------------ |
| `ready`    | `boolean`     | 是否已就绪（收到 iframe ready 通知） |
| `version`  | `string`      | 内嵌页协议版本                       |
| `document` | `DocumentApi` | 画板文件相关能力                     |
| `slides`   | `SlidesApi`   | 多画板管理能力                       |
| `history`  | `HistoryApi`  | 历史记录能力                         |
| `source` | `SourceApi` | [画板源码编辑](#source-edit)，构建时提交修改 |
| `mode`     | `ModeApi`     | 编辑器展示模式控制                   |
| `ai`       | `AiApi`       | AI 对话流式响应透传能力              |

#### `editor.document`

| 方法                   | 说明                             |
| ---------------------- | -------------------------------- |
| `loadContent(content: FileContentInput)` | 加载完整画板文件内容，由主站判断版本、迁移和校验 |
| `getContent(): Promise<FileContentLatest>` | 异步获取 iframe 当前实时画板内容 |

#### `editor.slides`

| 方法                             | 说明                                                                                 |
| -------------------------------- | ------------------------------------------------------------------------------------ |
| `getCount()`                     | 获取当前已知画板数量                                                                 |
| `getCurrentIndex()`              | 获取当前已知画板索引                                                                 |
| `getInfo(index?)` | 异步查询指定或当前画板信息 `{ index, exportIndex, cameraMode }`；`index` 从 0 开始，`exportIndex = index + 1`，`cameraMode` 为 `2d` 或 `3d`；自 SDK `2.15.0` 起支持 |
| `getViewCamera3d(index?)` | 优先读取已启用的 3D 固定视图，否则读取画板相机参数；2D 返回 `null` |
| `setViewCamera3d(options)` | 局部更新 3D 固定视图及启用状态，默认尺寸 1920 × 1080 |
| `getViewBounds(index?)`          | 异步获取指定或当前画板的有限画布导出视野 `{ left, top, right, bottom, scale }`；可直接传给 `exportImage`；无限画布返回 `null` |
| `setViewBounds(options)`         | 设置指定或当前画板的有限画布边界                                                     |
| `switchTo(index)`                | 切换画板                                                                             |
| `add()`                          | 在末尾新增画板                                                                       |
| `addAt(index)`                   | 在指定位置新增画板                                                                   |
| `remove(index)`                  | 删除指定画板                                                                         |
| `duplicate(index, targetIndex?)` | 复制画板                                                                             |
| `reorder(fromIndex, toIndex)`    | 重排画板                                                                             |
| `exportImage(options)`           | 按 `view` / `contain` / `size` 模式导出 PNG、JPG 或 SVG，返回 `ExportedSlideImage[]` |
| `exportLatex(options?)`          | 将画板导出为 LaTeX/TikZ 源码，返回 `ExportedLatex[]`                                 |

##### `editor.slides.setViewBounds(options)`

设置有限画布的世界坐标边界。参数与 MCP 保持一致，使用 `left`、`top`、`bottom`、`right`；`index` 省略时设置当前画板。

```ts
await editor.slides.setViewBounds({
  left: -10,
  top: 6,
  bottom: -6,
  right: 10,
  index: 1,
});
```

##### `editor.slides.exportImage(options)`

所有模式均读取文件中的 `camera.scale`；文件未提供时默认为 `50`。`slideIndices` 使用从 `1` 开始的画板索引，省略时导出全部画板。

适合精确指定导出视野时使用 `view`。2D 画板传 `viewBound`：

```ts
const images = await editor.slides.exportImage({
  mode: 'view',
  slideIndices: [1],
  format: 'png',
  viewBound: { left: -5, top: 5, right: 5, bottom: -5, scale: 50 },
  pixelRatio: 2,
});
```

`viewBound` 的 `left`、`top`、`right`、`bottom` 均为世界坐标边界，`scale` 为可选的相机缩放比例。省略 `scale` 时使用目标画板文件中的 `camera.scale`。

3D 画板传同级的 `viewCamera3d`，允许传入 `{}`。本次传入的字段覆盖基础视图：优先使用目标画板已启用的固定视图；未启用或没有配置时使用该画板的 `camera3d`，逻辑视口默认 `1024 × 1024` 且不截取。已关闭但保留的配置不参与读取。`width`、`height` 是完整逻辑视口尺寸；`pixelRatio` 放大最终物理像素，`scale` 决定可见世界范围。可覆盖 `projection`、`obliqueAngle`、`obliqueScaleRatio`，以及 `cropEnabled` / `crop`；单次导出的角度单位为弧度。

```ts
const images = await editor.slides.exportImage({
  mode: 'view',
  slideIndices: [2],
  format: 'png',
  viewCamera3d: {
    offset: [0, 0, 0],
    yaw: Math.PI / 4,
    pitch: Math.PI / 6,
    scale: 0.2,
    width: 1200,
    height: 800,
  },
  pixelRatio: 2,
});
```

一个 `view` 请求可以同时传 `viewBound` 与 `viewCamera3d`，用于批量导出混合 2D/3D 画板；每张画板自动读取适用字段。2D 画板未提供 `viewBound`、或 3D 画板未提供 `viewCamera3d` 时会报错。3D 仅支持 PNG、JPG；对 3D 画板请求 SVG 会报错。

适合完整包住全部内容且不限定最终宽高时使用 `contain`：

```ts
const images = await editor.slides.exportImage({
  mode: 'contain',
  format: 'svg',
  pixelRatio: 1,
  padding: { horizontal: 24, vertical: 16 },
});
```

输出相机以内容可视包围盒为中心。最终尺寸为 `内容包围盒 × camera.scale × pixelRatio`，再加两侧 `padding`。`padding` 是最终输出中的每侧绝对像素，也可传单个数字表示四边相同。

适合需要固定最终输出宽高时使用 `size`：

```ts
const images = await editor.slides.exportImage({
  mode: 'size',
  format: 'jpg',
  width: 1200,
  height: 900,
  minPadding: { horizontal: 40, vertical: 32 },
  quality: 0.92,
});
```

`size` 不接收 `pixelRatio`。实现会从目标宽高扣除每侧 `minPadding`，再根据内容可视包围盒自动计算 pixelRatio，使内容完整缩放、居中，并严格输出指定的 `width × height`。`quality` 仅对 JPG 生效，范围为 `0～1`。

每张图片的返回结构为：

```ts
interface ExportedSlideImage {
  index: number; // 1-based 画板索引
  blob: Blob;
  format: 'png' | 'jpg' | 'svg';
  width: number;
  height: number;
}
```

##### `editor.slides.exportLatex(options?)`

需要继续编辑、排版或编译几何图形时，可直接导出 LaTeX/TikZ 源码：

```ts
const items = await editor.slides.exportLatex({
  slideIndices: [1, 3],
  standalone: true,
});
```

- `slideIndices`：可选，使用从 `1` 开始的索引；省略时导出全部画板。
- `standalone`：可选，默认 `true`。为 `true` 时生成包含 document class、依赖宏包及 document 环境的可独立编译文档；为 `false` 时仅生成 TikZ 片段。
- 导出使用文件中的 camera 信息，并按画板完整可视包围盒确定 TikZ 的 bounding box 与裁剪区域。

返回结构为：

```ts
interface ExportedLatex {
  index: number; // 1-based 画板索引
  code: string;
  assets: Array<{ path: string; blob: Blob; mediaType: string }>;
  blob: Blob; // 有图片时为 ZIP，否则为 TeX
  fileName: string;
  format: 'tex' | 'zip';
}
```

`blob` 可直接下载；当画板包含图片时，ZIP 内同时包含 `slide-N.tex` 和
TikZ 通过相对路径引用的 `images/*` 文件。

#### `editor.history`

| 方法                | 说明                 |
| ------------------- | -------------------- |
| `getCount()`        | 获取当前已知历史步数 |
| `getCurrentIndex()` | 获取当前已知历史游标 |
| `undo()`            | 撤销                 |
| `redo()`            | 重做                 |
| `jumpTo(index)`     | 跳转到指定历史位置   |
| `canUndo()`         | 判断是否可撤销       |
| `canRedo()`         | 判断是否可重做       |
| `clear()`           | 清空历史             |

#### `editor.mode`

| 方法                          | 说明             |
| ----------------------------- | ---------------- |
| `getUiConfig()`               | 获取当前 UI 配置 |
| `setUiConfig(config)`         | 更新 UI 配置     |
| `setMasterTemplate(template)` | 设置母版风格     |

#### `editor.ai`

| 方法                | 说明                                                                |
| ------------------- | ------------------------------------------------------------------- |
| `setDraft()`        | 设置 AI 对话框草稿，支持 `text`、`images`、`openPanel`、`focus`     |
| `clearDraft()`      | 清空 AI 对话框草稿文本与图片                                        |
| `consumeStream()`   | 消费接入方后端返回的大角几何标准 SSE 流，并实时转发给 iframe        |
| `pushStreamEvent()` | 高级接口；接入方已自行解析 SSE 或使用非标准传输时，手动推送流式事件 |

#### 编辑器事件

`editor.on(event, listener)` 当前支持以下事件：

| 事件名          | 事件数据                                                   | 说明                                                                              |
| --------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `ready`         | `{ type: 'ready', mode, version }`                         | iframe 初始化完成                                                                 |
| `contentChange` | `{ type: 'contentChange', source, content }`               | 用户、AI 或 SDK 加载内容后回传完整 `FileContentLatest`                            |
| `slideChange`   | `{ type: 'slideChange', index }`                           | 用户在 iframe 内切换画板后回传当前索引                                            |
| `save`          | `{ type: 'save', stage: 'request' \| 'success', content }` | `stage: 'request'` 时用于宿主处理保存，`stage: 'success'` 时表示保存成功后的通知  |
| `aiRequest`     | `{ type: 'aiRequest', payload, signal }`                   | iframe 发起 AI 请求，宿主应调用自有后端并将响应流交给 `editor.ai.consumeStream()` |
| `aiCancel`      | `{ type: 'aiCancel', runId, reason }`                      | 用户停止生成、新请求替代旧请求或 editor 销毁时触发                                |

#### `editor.resize(): void`

主动通知内嵌页重新测量容器尺寸并重绘画布。

调用后会通过 `postMessage` 向 iframe 发送一条 `{ type: 'resize' }` 消息；内嵌页（如 studio-web 的 `embedEditBridge`）收到后会自行测量容器尺寸并同步重绘画布一帧，使画布采用恢复可见后的真实尺寸。

SDK 内部已通过 `ResizeObserver` 在容器从隐藏（`display:none`，尺寸为 0）变为可见时**自动触发一次** `resize`；当宿主以其它方式改变容器尺寸（如布局切换、面板展开）而未触发该场景时，可手动调用此方法强制刷新。

#### 事件与销毁

- `editor.on(event, listener)` / `editor.off(event, listener)`
- `editor.destroy(): Promise<void>`

##### `presentation.destroy(): Promise<void>`

销毁实例，移除 iframe 与事件监听，并拒绝所有未完成的 pending 请求。

---

### Source Edit


演示和编辑实例都提供 `source` 属性。两种模式的区别在于默认打开的内容，以及构建后是否更新当前画板。


#### 方法与参数

| 方法 | 输入与返回值 |
| --- | --- |
| `source.open(content?)` | 可传入已解析的工程对象。返回 `workspaceId`、`pageCount` 和 `pages`。每个实例只保留一个工作区，重新打开会使旧 ID 失效。 |
| `source.compile(input)` | 检查单页源码和样式，返回 `success`、`page` 和 `diagnostics`。 |
| `source.query({ ...input, commands })` | 按顺序执行只读查询。数组中每项限一条 `eval` 或 `check_style` 命令，逐条结果见 `results`。 |
| `source.render({ ...input, format, scale })` | 生成单页预览。格式可选 `png`（默认）或 `jpg`，缩放范围 0.5–4，默认 1。成功时 `image` 包含 `dataUrl`、`width` 和 `height`。 |
| `source.build({ workspaceId, pages, historyLabel? })` | 构建整个工程，成功时返回 `content`，可序列化为 `.algeo` 文件。`historyLabel` 仅在编辑模式生效。 |

单页输入 `input` 由 `workspaceId` 和完整的页面字段 `page`、`originId`、`source`、`style` 组成。编译、查询和预览都读取本次提交的文本，不会修改当前画板。

**构建时请提交全部页面**（1–100 页）。未提交的页面会被移除。重排后从 1 开始连续编号，保留原页的 `originId`，新增页使用 `null`。

#### 演示模式下创建并预览线段

以下示例在本地 HTML 页面运行，`container` 为有实际宽高的容器。

```ts
const board = await AlgeoSdk.createPresentation(container)
const { workspaceId, pages } = await board.source.open()
const page = pages[0]
page.source = [
  'mode 2d',
  'view_bounds (-4, 4, -3, 3, 80)',
  'def A := Point(0, 0)',
  'def B := Point(3, 0)',
  'def AB := Segment(A, B)',
].join('\n')
page.style = 'AB { color: #2563EB; }'
const input = { ...page, workspaceId }
const check = await board.source.compile(input)
if (!check.success) throw new Error(JSON.stringify(check.diagnostics))
const query = await board.source.query({ ...input, commands: ['eval AB.length', 'check_style #AB'] })
console.log(query.results)
const preview = await board.source.render({ ...input, format: 'png', scale: 1 })
if (preview.success) console.log(preview.image.width, preview.image.height)
const result = await board.source.build({ workspaceId, pages })
if (result.success) await board.loadFile(result.content)
```


源码错误通过 `success: false` 和 `diagnostics` 返回。参数无效、鉴权失败或工作区过期时，Promise 会被拒绝。如果编辑期间画板发生变化，`build()` 会报 `SOURCE_CONFLICT`。请保留草稿，重新调用 `open()` 读取最新画板，合并后再提交。写回云端文件时仍需按下载版本检查冲突。

---

### 错误处理

所有异步方法在失败时会 reject `AlgeoError`：

```javascript
try {
  await sdk.loadShareById('invalid');
} catch (e) {
  if (e.name === 'AlgeoError') {
    console.error(e.code, e.message, e.details);
  }
}
```

**常见错误码：**

| 错误码             | 说明                                              |
| ------------------ | ------------------------------------------------- |
| `IFRAME_NOT_READY` | iframe 未加载完成即调用方法                       |
| `TIMEOUT`          | 请求或初始化超时（30 秒）                         |
| `DESTROYED`        | SDK 已销毁                                        |
| `MISSING_APP_ID`   | 编辑模式缺少 `auth.appId`                         |
| `BAD_REQUEST`      | 非法请求（如重复 init、演示模式白名单校验未通过） |


### 3D 固定视图

3D 画板使用 `exportImage` 的 `contain` / `size` 模式时，视角和投影参数优先读取目标画板已启用的固定视图，未启用或没有配置时读取目标画板相机；完整内容的包围盒决定导出构图，不使用固定视图的截取范围。

`slides.getViewCamera3d(index?)` 查询指定画板的固定视图，`index` 从 0 开始，省略时查询当前画板。3D 画板优先返回已启用的固定视图；未启用或没有配置时返回画板相机已有的 offset、角度、scale 和投影参数，width、height、crop 字段省略。2D 画板返回 `null`。

`slides.setViewCamera3d({ index?, enabled?, viewCamera3d? })` 设置 3D 固定视图，支持局部更新。提供 `viewCamera3d` 时默认启用；显式指定 `enabled` 时以其为准。`enabled: false` 仅关闭，保留已有参数；单独设置 `enabled: true` 会启用已有参数，无配置时创建默认视图。参数和开关作为一次可撤销操作保存，不切换画板，也不移动编辑相机。2D 画板不能设置此配置。

```typescript
const view = await editor.slides.getViewCamera3d(0);
await editor.slides.setViewCamera3d({
  index: 0,
  viewCamera3d: {
    yawDeg: 45,
    pitchDeg: 30,
    width: 1920,
    height: 1080,
    crop: { left: 240, top: 135, right: 1680, bottom: 945 },
  },
});
await editor.slides.setViewCamera3d({ index: 0, viewCamera3d: { crop: null } });
await editor.slides.setViewCamera3d({ index: 0, enabled: false });
// 此时 getViewCamera3d(0) 返回画板 camera3d 的已有参数，不读取保留的固定视图。
```

固定视图已启用时返回的 `Partial<ViewCamera3d>` 包含 `offset`、`yawDeg`、`pitchDeg`、`scale`、`projection`、`obliqueAngleDeg`、`obliqueScaleRatio`、`width`、`height`、`crop`。设置时均为可选字段，省略字段沿用保存值。无保存值时默认：`offset: [0,0,0]`、三个角度均为 `45`、`scale: 0.1`、`projection: 'orthographic'`、`obliqueScaleRatio: 0.5`、`width: 1920`、`height: 1080`、`crop: null`。

所有角度单位为**度**，内部持久化为弧度。`projection` 支持 `orthographic`、`perspective`、`oblique`。所有数值必须有限；`scale` 范围为 `0.0001–100`，宽高为 `100–2000` 的整数，与编辑器固定视图限制一致；`obliqueScaleRatio >= 0`。

`crop` 为完整逻辑视口内的截取矩形，左上角为原点，X 向右、Y 向下，单位为逻辑像素，满足 `0 <= left < right <= width`、`0 <= top < bottom <= height`，截取宽高至少为 1 像素。传入 `crop: null` 取消截取；省略则保留。缩小视口导致原截取框越界时会报错，可同时更新或清除截取框。`pixelRatio` 仅属于单次导出，不写入固定视图。

无效索引抛出 `INVALID_SLIDE_INDEX`；设置 2D 画板抛出 `UNSUPPORTED_CAMERA_MODE`；无效配置抛出 `INVALID_VIEW_CAMERA_3D`。固定视图接口使用的度数字段与旧版 `exportImage` 相机覆盖项的弧度字段不同，不能将角度字段直接混用。


