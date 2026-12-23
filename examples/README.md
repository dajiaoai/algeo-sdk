# Algeo SDK 示例

本目录包含内嵌画板的不同用法示例。

## 运行方式

在 `algeo-sdk` 目录下执行：

```bash
npx serve .
```

然后访问 http://localhost:3000/examples/ 或直接打开各 HTML 文件。

或仅启动 examples 目录：

```bash
npx serve examples
```

访问 http://localhost:3000/

## 推荐使用方式

- **直接 iframe**：在 iframe 的 `src` 中直接带分享 ID（如 `01-basic-iframe.html`）
- **演示模式**：使用 `createPresentation` 快速创建演示模式实例（如 `02-sdk-usage.html`）
- **编辑模式预接入**：使用 `createEditor` 提前联调未来的内嵌编辑页（如 `06-editor-mode.html`）

## 示例列表

| 文件                                 | 模式     | 能力说明                                                        |
| ------------------------------------ | -------- | --------------------------------------------------------------- |
| 01-basic-iframe.html                 | 演示模式 | 展示基础 iframe 嵌入方式，以及常见页面布局下的展示效果          |
| 02-sdk-usage.html                    | 演示模式 | 展示如何用 `createPresentation` 快速创建可嵌入的演示实例        |
| 03-switch-slide.html                 | 演示模式 | 展示多画板演示内容的切换能力，适合课件式或分页式内容播放        |
| 04-load-file.html                    | 演示模式 | 展示宿主加载 JSON 文件内容后，在 iframe 中直接进行演示          |
| 06-editor-mode.html                  | 编辑模式 | 展示编辑器模式的基础接入方式，以及 UI 配置和嵌入参数控制能力    |
| 07-document-api.html                 | 编辑模式 | 展示宿主通过 DocumentApi 取回当前画板内容，读取最新的结构化数据 |
| 08-slides-api.html                   | 编辑模式 | 展示宿主通过 SlidesApi 切换、新增、复制、删除与重排画板         |
| 09-history-api.html                  | 编辑模式 | 展示宿主通过 HistoryApi 读取、撤销、重做、跳转与清空历史记录    |
| 10-editor-events.html                | 编辑模式 | 展示 editor.on 监听 contentChange、slideChange 与 save 事件     |
| 11-editor-share-id.html              | 编辑模式 | 展示如何加载指定 shareId 的文件数据                             |
| 12-export-slide-image.html           | 编辑模式 | 展示导出指定画板或全部画板图片                                  |
| 13-ai-chat.html                      | 编辑模式 | 展示 AI 对话面板、aiRequest 事件与 SSE 流透传                   |
| 14-master-template.html              | 编辑模式 | 通过 `setMasterTemplate` 应用母版                               |
| 15-presentation-master-template.html | 演示模式 | 通过 `setMasterTemplate` 应用母版                               |
| 16-hidden-tab-resize.html            | 演示 + 编辑 | 切换可见时调用 `resize()` 重绘画布 |
| 17-resource-library.html             | 编辑模式 | 接入自有图片资源库，并切换查看可视化结果与协议数据结构 |
| 18-custom-fonts.html                 | 编辑模式 | 编辑并执行实例化代码，体验自定义字体与系统字体配置 |
| 19-finite-canvas.html                | 编辑模式 | 读取和设置指定或当前画板的有限画布边界             |
| 20-repl.html                         | 演示 + 编辑 | 分类体验 REPL 指令 |
| [动态课件播放控制](21-reveal-playback.html) | 演示模式 | 默认打开课件 `3NMN2ZWF` 的第 2 页，可测试步骤跳转和演示界面配置，也可手动加载其他课件 |
| [画板源码编辑](22-source-edit.html) / [编辑历史](22-source-edit.html?mode=editor) | 演示、编辑模式 | 打开多页工程，编译、查询、渲染和导出。须配置支持 sourceEdit 的嵌入页和本地构建 SDK |


## 全屏支持

所有示例中的 iframe 均添加了 `allow="fullscreen"`，以支持内嵌画板的全屏功能。SDK 方式创建的 iframe 由 SDK 自动设置该属性。

## 测试说明

- 在示例首页配置真实的分享 ID；各示例会统一读取 `config.js` 中的配置，并在首次创建 iframe 时加载该分享文件
- 示例右下角显示当前使用的 `baseUrl`，使用 SDK 的示例同时显示实际加载的 SDK 版本。

## 切换 SDK 来源与版本

在示例首页打开「配置」，选择 SDK 来源并保存。浏览器会记住配置，新打开或刷新的示例页会使用所选地址。

- **自定义路径**是默认选项，预填 `../dist/algeo-sdk.umd.js`。测试本地构建时，在 `algeo-sdk` 目录执行 `npm run build`，再用 `npx serve .` 提供整个目录。也可以填写其他 HTTP(S) URL 或相对路径。
- **npmjs** 切换时默认选中 `latest`，也可搜索已发布版本或输入完整版本号。示例通过 jsDelivr 加载选定版本。

首页会预览实际加载地址。选择「重置」可恢复默认配置。较早版本可能缺少部分示例所需的 API。
