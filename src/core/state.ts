import {
  DocumentItem,
  Passage,
  SavedNote,
  HistoryEntry,
  QuizQuestion,
  AppMode,
  AppView,
  SearchScope
} from '../types';
import { tf, tok } from './nlp';

export const SEED_PASSAGES: Passage[] = [
  {
    page: 42,
    para: 1,
    text: "Navigation is more than the act of reaching a destination; it is the dialogue between intent and uncertainty. The navigator does not command the sea, but learns its language, and in that learning, discovers pathways that charts alone could never reveal."
  },
  {
    page: 42,
    para: 2,
    text: "A true course is not the shortest line, but the truest one \u2014 shaped by wind and current, by observation and judgment. To navigate is to accept that the journey will instruct you as much as any map."
  },
  {
    page: 42,
    para: 3,
    text: "Thus, the navigator cultivates three virtues: patience to watch, humility to learn, and courage to alter."
  },
  {
    page: 42,
    para: 4,
    text: "For the sea reveals its secrets only to those who respect its vastness."
  },
  {
    page: 43,
    para: 1,
    text: "The instruments of navigation are not oracles. A compass indicates direction, never destination; a sextant fixes position, never purpose. The judgment that binds them together remains entirely human."
  },
  {
    page: 43,
    para: 2,
    text: "Dead reckoning is the humblest of the arts: knowing where you were, how fast you moved, and in what direction, you may estimate where you are. Every error compounds, so the wise navigator corrects often and trusts no single reading."
  },
  {
    page: 44,
    para: 1,
    text: "Storms are not obstacles to navigation but its truest examination. In calm water any heading appears correct; only under pressure does a course prove sound or fail."
  },
  {
    page: 44,
    para: 2,
    text: "The keeper of a lighthouse performs the opposite labour of the navigator. One moves and must know where; the other stays and must be found. Both serve the same purpose: safe arrival."
  },
  {
    page: 45,
    para: 1,
    text: "Charts age. Coastlines shift, sandbars migrate, channels silt closed. A chart is a record of the past presented as a claim about the present, and must always be read with that suspicion."
  }
];

class StateManager {
  public library: DocumentItem[] = [];
  public activeDocId: number = 0;
  public searchScope: SearchScope = 'active';
  public mode: AppMode = 'doc';
  public currentView: AppView = 'home';
  public savedNotes: SavedNote[] = [];
  public history: HistoryEntry[] = [];
  public chatHistory: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  public lastAnswer: SavedNote | null = null;
  public lastQuiz: QuizQuestion[] = [];
  public gen: number = 0;
  public loadedFile: boolean = false;

  constructor() {
    this.savedNotes = this.loadSavedNotes();
  }

  public get activeDoc(): DocumentItem | undefined {
    return this.library[this.activeDocId];
  }

  public addToLibrary(name: string, passages: Passage[]): number {
    const id = this.library.length;
    const vecs = passages.map(p => tf(tok(p.text)));
    const pages = [...new Set(passages.map(p => p.page))].sort((a, b) => a - b);
    
    this.library.push({
      id,
      name,
      passages,
      vecs,
      pages: pages.length ? pages : [1]
    });
    return id;
  }

  public setActiveDoc(id: number): DocumentItem | undefined {
    if (this.library[id]) {
      this.activeDocId = id;
    }
    return this.activeDoc;
  }

  public pushHistory(entry: HistoryEntry): void {
    this.history.unshift(entry);
    if (this.history.length > 12) {
      this.history.pop();
    }
  }

  public saveNote(note: SavedNote): void {
    this.savedNotes.unshift(note);
    this.persistSavedNotes();
  }

  public removeSavedNote(index: number): void {
    this.savedNotes.splice(index, 1);
    this.persistSavedNotes();
  }

  private loadSavedNotes(): SavedNote[] {
    try {
      return JSON.parse(localStorage.getItem('lighthouse-saved') || '[]');
    } catch {
      return [];
    }
  }

  private persistSavedNotes(): void {
    try {
      localStorage.setItem('lighthouse-saved', JSON.stringify(this.savedNotes));
    } catch (err) {
      console.error('Failed to persist saved notes', err);
    }
  }
}

export const appState = new StateManager();
