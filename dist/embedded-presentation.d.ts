import type { SourceApi } from './source';
import { EmbeddedTarget } from './embedded-target';
import { AlgeoError, type AlgeoPresentationCreateOptions, type EmbeddedPresentationEventListenerMap, type EmbeddedPresentationEventMap, type EmbeddedPresentationEventName, type FileContentInput, type GetSlideCountResult, type LoadFileResult, type LoadShareByIdResult, type PresentationModeApi, type PresentationPlaybackResult, type ReplResult, type SwitchSlideResult } from './shared';
export declare class EmbeddedPresentation extends EmbeddedTarget<EmbeddedPresentationEventMap, EmbeddedPresentationEventName, EmbeddedPresentationEventListenerMap> {
    readonly mode: PresentationModeApi;
    readonly source: SourceApi;
    private sourceRequest;
    private appId;
    private whitelistCheck?;
    private whitelistError?;
    private uiConfig;
    constructor(container: HTMLElement);
    initialize(options?: AlgeoPresentationCreateOptions, baseUrl?: string): Promise<void>;
    resize(): void;
    protected acceptsEventMessage(): boolean;
    setWhitelistError(error: AlgeoError): void;
    private checkWhitelist;
    private hasDirectAccess;
    private ensureMethodAccess;
    loadShareById(id: string): Promise<LoadShareByIdResult>;
    loadFile(content: FileContentInput): Promise<LoadFileResult>;
    switchSlide(index: number): Promise<SwitchSlideResult>;
    /** 播放课件的下一步，当前画板结束后前进到下一张画板。 */
    nextStep({ skipAnimation }?: {
        skipAnimation?: boolean;
    }): Promise<PresentationPlaybackResult>;
    /** 回退一个课件步骤，当前画板处于起始状态时回到上一张画板的结束状态。 */
    previousStep(): Promise<PresentationPlaybackResult>;
    /** 跳过动画，定位到当前画板的 'start'、'end' 或指定步骤编号对应的状态。 */
    seekReveal(target: string): Promise<PresentationPlaybackResult>;
    getSlideCount(): Promise<GetSlideCountResult>;
    repl(command: string): Promise<ReplResult>;
}
