import type { FileContentLatest } from '@dajiaoai/algeo-protocol';
import type { FileContentInput } from './shared';
export interface SourcePage {
    /** 1-based, matching pageN.source. */
    page: number;
    /** Keep the ID across moves. Use null only for new pages. */
    originId: string | null;
    source: string;
    style: string;
}
export interface SourceWorkspace {
    workspaceId: string;
    pageCount: number;
    pages: SourcePage[];
}
export interface SourceDiagnostic {
    severity: 'error' | 'warning';
    type: 'syntax' | 'reference' | 'evaluation' | 'style' | 'runtime';
    file: 'source' | 'style';
    message: string;
    objectId?: string;
    line?: number;
    column?: number;
}
export type SourcePageInput = SourcePage & {
    workspaceId: string;
};
export interface SourceCompileResult {
    success: boolean;
    page: number;
    diagnostics: SourceDiagnostic[];
}
export type SourceQueryInput = SourcePageInput & {
    commands: string[];
};
export interface SourceQueryResult extends SourceCompileResult {
    results: {
        command: string;
        success: boolean;
        output: string;
        error?: string;
    }[];
}
export type SourceRenderInput = SourcePageInput & {
    format?: 'png' | 'jpg';
    scale?: number;
};
export type SourceRenderResult = SourceCompileResult & ({
    success: true;
    image: {
        dataUrl: string;
        width: number;
        height: number;
    };
} | {
    success: false;
    image?: never;
});
export type SourceBuildInput = Pick<SourceWorkspace, 'workspaceId' | 'pages'> & {
    /** Editor only. A successful change adds one undo step. */
    historyLabel?: string;
};
export type SourceBuildResult = {
    pageCount: number;
    diagnostics: (SourceDiagnostic & {
        page: number;
    })[];
} & ({
    success: true;
    content: FileContentLatest;
} | {
    success: false;
    content?: never;
});
/** Operations take complete drafts. Only editor.build commits to the live document. */
export interface SourceApi {
    /** Replaces this instance's previous workspace. Without content, edit the current editor document or a blank presentation. */
    open(content?: FileContentInput): Promise<SourceWorkspace>;
    compile(input: SourcePageInput): Promise<SourceCompileResult>;
    query(input: SourceQueryInput): Promise<SourceQueryResult>;
    render(input: SourceRenderInput): Promise<SourceRenderResult>;
    /** Editor: commit all pages together. Presentation: export only. */
    build(input: SourceBuildInput): Promise<SourceBuildResult>;
}
