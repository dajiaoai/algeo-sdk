import {
  AlgeoError,
  type AlgeoEmbedMode,
  buildEmbedSrc,
  EMBED_TIMEOUT_MS,
  EMBED_ERROR_CODES,
  type EmbedInitOptions,
  type EmbedRequestMessage,
  generateRequestId,
  type EmbedEventMessage,
  isAiRequestMessage,
  isEmbedEventMessage,
  isReadyMessage,
  isLocalFileHost,
  isLocalLoopbackHost,
  isResourceLibraryRequestMessage,
  isMasterTemplateRequestMessage,
  isResponseMessage,
  isSaveRequestMessage,
  type ReadyEvent,
  type TEventName,
} from './shared';

export abstract class EmbeddedTarget<
  EventMap extends {
    ready: ReadyEvent;
  },
  EventName extends keyof EventMap & string,
  ListenerMap extends Record<EventName, (event: any) => void>,
> {
  protected iframe?: HTMLIFrameElement;
  protected pending = new Map<
    string,
    {
      resolve: (value: unknown) => void;
      reject: (err: AlgeoError) => void;
    }
  >();
  private listenerBuckets = new Map<EventName, Set<ListenerMap[EventName]>>();
  private messageHandler?: (e: MessageEvent) => void;
  private destroyed = false;
  protected _ready = false;
  protected shareLoaded = false;
  private iframeOrigin = '';
  protected _version: string | null = null;
  private resizeObserver?: ResizeObserver;
  private lastContainerSize: { width: number; height: number } = {
    width: 0,
    height: 0,
  };

  protected constructor(
    protected readonly container: HTMLElement,
    protected readonly embedMode: AlgeoEmbedMode,
  ) {}

  get ready(): boolean {
    return this._ready;
  }

  get version(): string | null {
    return this._version;
  }

  /**
   * 主动通知内嵌页重新测量尺寸并重绘画布。
   */
  resize(): void {
    if (this.destroyed || !this._ready) {
      return;
    }

    this.postEvent('resize');
  }

  on<T extends EventName>(event: T, listener: ListenerMap[T]): () => void {
    let bucket = this.listenerBuckets.get(event) as
      | Set<ListenerMap[T]>
      | undefined;
    if (!bucket) {
      bucket = new Set<ListenerMap[T]>();
      this.listenerBuckets.set(event, bucket as Set<ListenerMap[EventName]>);
    }
    bucket.add(listener);
    return () => this.off(event, listener);
  }

  protected getListeners<T extends EventName>(event: T): ListenerMap[T][] {
    const bucket = this.listenerBuckets.get(event) as
      | Set<ListenerMap[T]>
      | undefined;
    return bucket ? Array.from(bucket) : [];
  }

  off<T extends EventName>(event: T, listener: ListenerMap[T]): void {
    const bucket = this.listenerBuckets.get(event) as
      | Set<ListenerMap[T]>
      | undefined;
    bucket?.delete(listener);
  }

  protected emit<T extends EventName>(event: T, payload: EventMap[T]): void {
    const bucket = this.listenerBuckets.get(event) as
      | Set<ListenerMap[T]>
      | undefined;
    bucket?.forEach((listener) => listener(payload));
  }

  protected handleEventMessage(
    _event: Extract<EventMap[EventName], EmbedEventMessage>,
  ): void {}

  protected acceptsEventMessage(): boolean {
    return true;
  }

  protected handleRequestMessage(
    _message: EmbedRequestMessage,
    _sourceWindow: Window,
  ): boolean {
    return false;
  }

  private cleanupMessageHandler(): void {
    if (this.messageHandler) {
      window.removeEventListener('message', this.messageHandler);
      this.messageHandler = undefined;
    }
  }

  private cleanupIframe(): void {
    if (this.iframe?.parentNode) {
      this.iframe.parentNode.removeChild(this.iframe);
    }
    this.iframe = undefined;
  }

  private resetRuntimeState(): void {
    this._ready = false;
    this._version = null;
    this.cleanupResizeObserver();
  }

  protected async init(options: EmbedInitOptions): Promise<void> {
    if (this.iframe) {
      throw new AlgeoError(
        '请勿多次调用init方法。',
        EMBED_ERROR_CODES.BAD_REQUEST,
      );
    }

    return new Promise((resolve, reject) => {
      const src = buildEmbedSrc({
        ...options,
        mode: this.embedMode,
      });
      const iframeOrigin = new URL(src, window.location.href).origin;
      this.iframeOrigin = iframeOrigin;

      let settled = false;
      let initTimeoutId: ReturnType<typeof setTimeout> | undefined;

      const finalizeFailure = (error: AlgeoError) => {
        if (settled) {
          return;
        }

        settled = true;
        if (initTimeoutId) {
          clearTimeout(initTimeoutId);
        }
        this.resetRuntimeState();
        this.cleanupMessageHandler();
        this.cleanupIframe();
        reject(error);
      };

      const finalizeSuccess = () => {
        if (settled) {
          return;
        }

        settled = true;
        if (initTimeoutId) {
          clearTimeout(initTimeoutId);
        }
        resolve();
      };

      const iframe = (this.iframe = document.createElement('iframe'));
      iframe.id = 'algeo-embed';
      iframe.src = src;
      iframe.allow = 'fullscreen';
      iframe.referrerPolicy = 'origin';
      iframe.style.width = '100%';
      iframe.style.height = '100%';
      iframe.style.border = 'none';
      iframe.addEventListener('error', () => {
        finalizeFailure(
          new AlgeoError(
            'iframe 初始化失败',
            EMBED_ERROR_CODES.IFRAME_NOT_READY,
          ),
        );
      });
      this.container.appendChild(iframe);
      this.setupResizeObserver();

      initTimeoutId = setTimeout(() => {
        finalizeFailure(
          new AlgeoError('iframe 初始化超时', EMBED_ERROR_CODES.TIMEOUT),
        );
      }, EMBED_TIMEOUT_MS);

      this.messageHandler = (e: MessageEvent) => {
        if (e.source !== iframe.contentWindow || e.origin !== iframeOrigin) {
          return;
        }

        const { data } = e;
        if (
          data?.type === 'localFileHostCheck' &&
          typeof data.requestId === 'string' &&
          isLocalFileHost()
        ) {
          iframe.contentWindow?.postMessage(
            { type: 'localFileHostConfirmed', requestId: data.requestId },
            iframeOrigin,
          );
          return;
        }
        if (
          this.embedMode === 'editor' &&
          data?.type === 'localLoopbackHostCheck' &&
          typeof data.requestId === 'string' &&
          isLocalLoopbackHost()
        ) {
          iframe.contentWindow?.postMessage(
            { type: 'localLoopbackHostConfirmed', requestId: data.requestId },
            iframeOrigin,
          );
          return;
        }
        if (
          this.embedMode === 'editor' &&
          e.origin === iframeOrigin &&
          data?.type === 'embedEditAuthorizationFailed'
        ) {
          finalizeFailure(
            new AlgeoError(
              '白名单校验未通过。请在开放平台将当前主机加入应用白名单后重试。',
              EMBED_ERROR_CODES.BAD_REQUEST,
            ),
          );
          return;
        }
        const shareId = options.initialId?.trim();
        if (this.embedMode === 'presentation' && shareId &&
            data?.type === 'presentationShareFailed' && data.shareId === shareId) {
          finalizeFailure(new AlgeoError(
            data.message || '加载分享内容失败',
            EMBED_ERROR_CODES.LOAD_SHARE_FAILED,
            { shareId },
          ));
          return;
        }
        if (isReadyMessage(data)) {
          if (this._ready) {
            return;
          }

          if (this.embedMode === 'presentation' && shareId) {
            if (!('loadedShareId' in data) || data.loadedShareId !== shareId) {
              finalizeFailure(new AlgeoError(
                '画板未确认目标分享加载成功，请检查主站版本。',
                EMBED_ERROR_CODES.LOAD_SHARE_FAILED,
                { shareId },
              ));
              return;
            }
            this.shareLoaded = true;
          }
          this._ready = true;
          this._version = data.version;
          this.resize();
          this.emit(
            'ready' as TEventName<EventName>,
            {
              type: 'ready',
              mode: this.embedMode,
              version: this._version,
            } as unknown as EventMap[TEventName<EventName>],
          );
          finalizeSuccess();
          return;
        }

        if (isResponseMessage(data)) {
          const pending = this.pending.get(data.requestId);
          if (!pending) {
            return;
          }

          this.pending.delete(data.requestId);
          if (data.success) {
            pending.resolve(data.result);
            return;
          }

          const err = data.error;
          pending.reject(
            new AlgeoError(
              err?.message ?? '未知错误',
              err?.code ?? EMBED_ERROR_CODES.UNKNOWN_ERROR,
              err?.details,
            ),
          );
          return;
        }

        if (
          (isSaveRequestMessage(data) ||
            isAiRequestMessage(data) ||
            isResourceLibraryRequestMessage(data) ||
            isMasterTemplateRequestMessage(data)) &&
          this.handleRequestMessage(data, iframe.contentWindow as Window)
        ) {
          return;
        }

        if (this.acceptsEventMessage() && isEmbedEventMessage(data)) {
          this.handleEventMessage(
            data as Extract<EventMap[EventName], EmbedEventMessage>,
          );
          this.emit(
            data.type as TEventName<EventName>,
            data as unknown as EventMap[TEventName<EventName>],
          );
        }
      };

      window.addEventListener('message', this.messageHandler);
    });
  }

  protected post<T>(
    type: string,
    payload: Record<string, unknown>,
  ): Promise<T> {
    const requestId = generateRequestId();
    const msg = { type, requestId, ...payload };

    return new Promise<T>((resolve, reject) => {
      if (this.destroyed) {
        reject(new AlgeoError('SDK 已销毁', EMBED_ERROR_CODES.DESTROYED));
        return;
      }

      if (!this._ready) {
        reject(
          new AlgeoError(
            'iframe 未加载完成',
            EMBED_ERROR_CODES.IFRAME_NOT_READY,
          ),
        );
        return;
      }

      const target = this.iframe?.contentWindow;
      if (!target) {
        reject(
          new AlgeoError(
            'iframe 未加载完成',
            EMBED_ERROR_CODES.IFRAME_NOT_READY,
          ),
        );
        return;
      }

      this.pending.set(requestId, {
        resolve: resolve as (value: unknown) => void,
        reject,
      });

      target.postMessage(msg, this.iframeOrigin);
      setTimeout(() => {
        if (this.pending.has(requestId)) {
          this.pending.delete(requestId);
          reject(new AlgeoError('请求超时', EMBED_ERROR_CODES.TIMEOUT));
        }
      }, EMBED_TIMEOUT_MS);
    });
  }

  protected postEvent(
    type: string,
    payload: Record<string, unknown> = {},
  ): void {
    if (this.destroyed || !this._ready) {
      return;
    }

    this.iframe?.contentWindow?.postMessage({ type, ...payload }, this.iframeOrigin);
  }

  /**
   * 让内嵌页重新测量尺寸并重绘画布：向 iframe 发送 `resize` 事件。
   * 真正的重绘逻辑由内嵌页（bridge）监听该消息后执行。
   */
  private setupResizeObserver(): void {
    if (typeof ResizeObserver === 'undefined' || !this.container) {
      return;
    }

    this.lastContainerSize = {
      width: this.container.clientWidth,
      height: this.container.clientHeight,
    };

    this.resizeObserver = new ResizeObserver(() => {
      const width = this.container.clientWidth;
      const height = this.container.clientHeight;
      const prev = this.lastContainerSize;
      this.lastContainerSize = { width, height };

      const becameVisible =
        (prev.width === 0 || prev.height === 0) && width > 0 && height > 0;
      if (becameVisible) {
        this.resize();
      }
    });

    this.resizeObserver.observe(this.container);
  }

  private cleanupResizeObserver(): void {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = undefined;
    }
  }

  async destroy(): Promise<void> {
    if (this.destroyed) {
      return;
    }

    this.destroyed = true;
    this.cleanupResizeObserver();
    this.cleanupMessageHandler();
    this.resetRuntimeState();

    this.pending.forEach(({ reject }) => {
      reject(new AlgeoError('SDK 已销毁', EMBED_ERROR_CODES.DESTROYED));
    });
    this.pending.clear();

    this.cleanupIframe();
  }
}
