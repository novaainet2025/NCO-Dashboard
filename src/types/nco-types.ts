/**
 * Job result data types - flexible structure for different operations
 */
export interface JobResultData {
    path?: string;
    content?: string;
    operation?: string;
    analysis?: string;
    documentation?: string;
    results?: string;
    metadata?: {
        model?: string;
        tokens?: number;
        duration?: number;
    };
    [key: string]: unknown;
}

export interface JobResult {
    success: boolean;
    message?: string;
    data?: JobResultData;
    error?: string;
}

export interface TaskResponse {
    id: string;
    status: 'pending' | 'running' | 'completed' | 'failed';
    result?: JobResult;
}

export interface KnowledgeEntry {
    id: string;
    pattern: string;
    solution: string;
    confidence: number;
}
