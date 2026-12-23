import type { SourceApi } from './source';
import { EmbeddedTarget } from './embedded-target';
import {
  AlgeoError,
  EMBED_ERROR_CODES,
  isLocalEmbedHost,
  type AlgeoPresentationCreateOptions,
  type AlgeoPresentationUiConfig,
  type EmbeddedPresentationEventListenerMap,
  type EmbeddedPresentationEventMap,
  type EmbeddedPresentationEventName,
  type FileContentInput,
  type GetSlideCountResult,
  type LoadFileResult,
  type LoadShareByIdResult,
  type PresentationModeApi,
  type PresentationPlaybackResult,
  type ReplResult,
  type SwitchSlideResult,
  validateFontConfig,
} from './shared';

export class EmbeddedPresentation extends EmbeddedTarget<
  EmbeddedPresentationEventMap,
  EmbeddedPresentationEventName,
  EmbeddedPresentationEventListenerMap
> {
  readonly mode: PresentationModeApi;

  readonly source: SourceApi = {
    open: content => this.sourceRequest('open', { content }),
    compile: input => this.sourceRequest('compile', input),
    query: input => this.sourceRequest('query', input),
    render: input => this.sourceRequest('render', input),
    build: input => this.sourceRequest('build', input),
  };

  private async sourceRequest<T>(operation: keyof SourceApi, input: object): Promise<T> {
    await this.ensureMethodAccess('source.' + operation);
    return this.post<T>('sourceEdit', { operation, input });
  }

  private appId = '';
  private whitelistCheck?: Promise<void>;
  private whitelistError?: AlgeoError;
  private uiConfig: AlgeoPresentationUiConfig = {
    logo: true,
    slidePanel: true,
    pencilToolbar: true,
    zoomControl: true,
  };

  constructor(container: HTMLElement) {
    super(container, 'presentation');

    this.mode = {
      getUiConfig: () => ({ ...this.uiConfig }),
      setUiConfig: async (config: Partial<AlgeoPresentationUiConfig>) => {
        await this.ensureMethodAccess('setUiConfig');
        await this.post('setUiConfig', { config });
        this.uiConfig = {
          ...this.uiConfig,
          ...config,
        };
      },
      setMasterTemplate: async (template) => {
        await this.ensureMethodAccess('setMasterTemplate');
        return this.post('setMasterTemplate', { template });
      },
    };
  }

  async initialize(
    options: AlgeoPresentationCreateOptions = {},
    baseUrl?: string,
  ): Promise<void> {
    const shareId = options.shareId?.trim();
    const appId = options.auth?.appId?.trim() ?? '';
    if (!this.iframe) {
      this.appId = appId;
      this.whitelistCheck = undefined;
    }
    // 非本地宿主无凭据时仅展示。
    if (!isLocalEmbedHost() && !shareId && !appId) {
      await this.init({ baseUrl, initialId: shareId });
      return;
    }

    this.uiConfig = {
      logo: true,
      slidePanel: true,
      pencilToolbar: true,
      zoomControl: true,
      ...options.ui,
    };

    if (options.fonts) {
      validateFontConfig(options.fonts);
    }

    await this.init({
      baseUrl,
      auth: options.auth,
      initialId: shareId,
    });

    if (!options.fonts && !options.ui) return;
    try {
      await this.ensureMethodAccess('initialize');
      if (options.fonts) {
        await this.post('setFontConfig', { config: options.fonts });
      }
      await this.post('setUiConfig', { config: this.uiConfig });
    } catch (error) {
      await this.destroy();
      throw error;
    }
  }

  override resize(): void {
    if (!this.ready) return;
    if (this.hasDirectAccess()) {
      super.resize();
      return;
    }
    if (!this.appId) return;
    // resize 为单向通知，校验失败时不发送，业务方法会返回具体错误。
    this.whitelistCheck ??= this.checkWhitelist(this.appId);
    void this.whitelistCheck.then(() => super.resize(), () => {});
  }

  protected override acceptsEventMessage(): boolean {
    return false;
  }

  setWhitelistError(error: AlgeoError): void {
    this.whitelistError = error;
  }

  private async checkWhitelist(appId: string): Promise<void> {
    if (!appId) {
      throw new AlgeoError(
        '请提供有效的 auth.appId 或加载有效的 shareId。',
        EMBED_ERROR_CODES.MISSING_APP_ID,
      );
    }

    const host = window.location.hostname;
    if (!host || !['http:', 'https:'].includes(window.location.protocol)) {
      throw new AlgeoError(
        '应用白名单校验需要 HTTP(S) 宿主域名。',
        EMBED_ERROR_CODES.BAD_REQUEST,
      );
    }
    const url = new URL('https://open.dajiaoai.com/console/api/whitelist/check');
    url.searchParams.set('appId', appId);
    url.searchParams.set('host', host);

    try {
      const response = await fetch(url.toString(), { cache: 'no-store' });
      if (response.ok && (await response.json()).matched === true) return;
    } catch {
      // 网络或响应解析失败时按鉴权失败处理。
    }

    throw new AlgeoError(
      `白名单校验未通过，appId="${appId}"，host="${host}"。请在开放平台将该主机加入应用白名单后重试。`,
      EMBED_ERROR_CODES.BAD_REQUEST,
    );
  }

  private hasDirectAccess(): boolean {
    return isLocalEmbedHost() || (!this.appId && this.shareLoaded);
  }

  private async ensureMethodAccess(methodName: string): Promise<void> {
    if (this.hasDirectAccess()) return;

    try {
      if (this.whitelistError) throw this.whitelistError;
      this.whitelistCheck ??= this.checkWhitelist(this.appId);
      await this.whitelistCheck;
    } catch (cause) {
      if (!(cause instanceof AlgeoError)) throw cause;
      const error = new AlgeoError(
        `演示模式调用 ${methodName} 鉴权失败。${cause.message}`,
        cause.code,
        cause.details,
      );
      console.error(error);
      throw error;
    }
  }

  async loadShareById(id: string): Promise<LoadShareByIdResult> {
    await this.ensureMethodAccess('loadShareById');
    return this.post<LoadShareByIdResult>('loadShareById', { id });
  }

  async loadFile(content: FileContentInput): Promise<LoadFileResult> {
    await this.ensureMethodAccess('loadFile');
    return this.post<LoadFileResult>('loadContent', { content });
  }

  async switchSlide(index: number): Promise<SwitchSlideResult> {
    await this.ensureMethodAccess('switchSlide');
    return this.post<SwitchSlideResult>('switchSlide', { index });
  }

  /** 播放课件的下一步，当前画板结束后前进到下一张画板。 */
  async nextStep(
    { skipAnimation }: { skipAnimation?: boolean } = {},
  ): Promise<PresentationPlaybackResult> {
    await this.ensureMethodAccess('nextStep');
    return this.post<PresentationPlaybackResult>('nextStep', { skipAnimation });
  }

  /** 回退一个课件步骤，当前画板处于起始状态时回到上一张画板的结束状态。 */
  async previousStep(): Promise<PresentationPlaybackResult> {
    await this.ensureMethodAccess('previousStep');
    return this.post<PresentationPlaybackResult>('previousStep', {});
  }

  /** 跳过动画，定位到当前画板的 'start'、'end' 或指定步骤编号对应的状态。 */
  async seekReveal(target: string): Promise<PresentationPlaybackResult> {
    await this.ensureMethodAccess('seekReveal');
    return this.post<PresentationPlaybackResult>('seekReveal', { target });
  }

  async getSlideCount(): Promise<GetSlideCountResult> {
    await this.ensureMethodAccess('getSlideCount');
    return this.post<GetSlideCountResult>('getSlideCount', {});
  }

  async repl(command: string): Promise<ReplResult> {
    await this.ensureMethodAccess('repl');
    return this.post<ReplResult>('repl', { command });
  }
}
