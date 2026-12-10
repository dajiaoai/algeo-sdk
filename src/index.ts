import { convertToLatest as convertProtocolContentToLatest } from '@dajiaoai/algeo-protocol';

export { AlgeoError, EMBED_ERROR_CODES, VERSION } from './shared';
export type {
  FileContentAny,
  FileContentLatest,
} from '@dajiaoai/algeo-protocol';

let hasWarnedAboutConvertToLatest = false;

/** @deprecated The iframe handles file migration when content is loaded. */
export const convertToLatest: typeof convertProtocolContentToLatest = (content) => {
  if (!hasWarnedAboutConvertToLatest) {
    hasWarnedAboutConvertToLatest = true;
    console.warn(
      '[Algeo SDK] convertToLatest is deprecated. The iframe handles file migration when content is loaded.',
    );
  }
  return convertProtocolContentToLatest(content);
};

export type {
  AiApi,
  AiCancelEvent,
  AiRawSseEventV1,
  AiRequestEvent,
  AiRunPayloadV1,
  AiStreamEventV1,
  AlgeoCreateOptions,
  AlgeoEditorAuthOptions,
  AlgeoEditorCreateOptions,
  AlgeoEditorSaveResult,
  AlgeoEditorUiConfig,
  AlgeoEmbedMode,
  AlgeoErrorPayload,
  AlgeoFontConfig,
  AlgeoFontFormat,
  AlgeoFontOption,
  AlgeoFontResource,
  AlgeoFontSource,
  AlgeoPresentationCreateOptions,
  AlgeoPresentationUiConfig,
  ContentChangeEvent,
  DocumentApi,
  FileContentInput,
  EmbeddedEditorEventListenerMap,
  EmbeddedEditorEventMap,
  EmbeddedEditorEventName,
  EmbeddedPresentationEventListenerMap,
  EmbeddedPresentationEventMap,
  EmbeddedPresentationEventName,
  ExportImageFormat,
  ExportImageOptions,
  ExportImageSizeMode,
  ExportImageViewMode,
  ExportImageContainMode,
  ExportViewBound,
  ExportViewBounds,
  ExportViewCamera3D,
  ExportPadding,
  ExportSlideImageOptions,
  ExportedSlideImage,
  ExportSlideImageResult,
  ExportLatexOptions,
  ExportedLatex,
  ExportLatexResult,
  ExportOfflineHtmlOptions,
  ExportOfflineHtmlResult,
  OfflineHtmlExportWarning,
  GetContentResult,
  GetSlideCountResult,
  HistoryApi,
  LoadFileResult,
  LoadShareByIdResult,
  ModeApi,
  PresentationModeApi,
  ReadyEvent,
  MasterTemplateItem,
  MasterTemplateCallbacks,
  MasterTemplateOperation,
  ResourceLibraryItem,
  ResourceLibraryPageInfo,
  ResourceLibraryProvider,
  ResourceLibraryQuery,
  ResourceLibraryQueryContext,
  ResourceLibraryResult,
  ReplResult,
  SetViewBoundsOptions,
  SetViewCamera3dOptions,
  ViewCamera3d,
  SlideChangeEvent,
  SlideIndexResult,
  SlideInfo,
  SlidesApi,
  SwitchSlideResult,
  SaveEvent,
} from './shared';

export { EmbeddedPresentation } from './embedded-presentation';
export { EmbeddedEditor } from './embedded-editor';
export {
  AlgeoSdk,
  create,
  createEditor,
  createPresentation,
  type EmbeddedInstance,
} from './sdk';
