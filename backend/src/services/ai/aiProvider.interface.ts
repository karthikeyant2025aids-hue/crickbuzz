export type AIFeature = 'ask_match' | 'commentary' | 'moderation' | 'summary';

export interface AICompletionRequest {
  feature: AIFeature;
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  timeoutMs?: number;
}

export interface AICompletionResponse {
  text: string;
  provider: string;
  model: string;
  tokenUsage: number;
}

export interface AIProvider {
  readonly name: string;
  isConfigured(): boolean;
  complete(req: AICompletionRequest): Promise<AICompletionResponse>;
}
