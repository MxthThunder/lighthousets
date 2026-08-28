export interface Passage {
  page: number;
  para: number;
  text: string;
}

export interface IngestedPassages extends Array<Passage> {
  ocrPages?: number;
  blockedScan?: boolean;
}

export interface DocumentItem {
  id: number;
  name: string;
  passages: Passage[];
  vecs: Map<string, number>[];
  pages: number[];
}

export interface RetrievalHit {
  i: number;
  score: number;
  margin: number;
  total: number;
  docId: number;
  crossDoc: boolean;
}

export interface SavedNote {
  q: string;
  a: string;
  cite: string;
}

export interface HistoryEntry {
  q: string;
  a: string;
  cite: string;
  tone: 'strong' | 'mid' | 'weak';
  docId: number;
}

export interface QuizQuestion {
  prompt: string;
  options: string[];
  answerIndex: number;
}

export interface DictionaryEntry {
  word: string;
  p?: string; // Part of speech: n, v, adj, adv
  d?: string; // Definition
}

export type AppView = 'home' | 'documents' | 'chat' | 'notes' | 'map';
export type AppMode = 'doc' | 'chat';
export type SearchScope = 'active' | 'all';

// Global augmentations for vendored libraries
declare global {
  interface Window {
    pdfjsLib?: any;
    Tesseract?: any;
    LH_DICT?: Record<string, { p?: string; d?: string }>;
  }
}
