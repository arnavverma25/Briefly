export interface Article {
  id: string;
  title: string;
  content: string;
  type: 'text' | 'url';
}

export enum VoiceName {
  Puck = 'Puck',
  Charon = 'Charon',
  Kore = 'Kore',
  Fenrir = 'Fenrir',
  Zephyr = 'Zephyr'
}

export interface GenerationState {
  status: 'idle' | 'fetching_content' | 'summarizing' | 'synthesizing' | 'ready' | 'error';
  message?: string;
}

export interface SummaryResult {
  script: string;
  headline: string;
}
