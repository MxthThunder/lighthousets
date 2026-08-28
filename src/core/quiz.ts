import { QuizQuestion } from '../types';
import { tf, tok } from './nlp';

/**
 * Shuffles an array in place using Fisher-Yates algorithm.
 */
export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Extracts key terms with weighted relevance based on frequency and sentence spread.
 */
export function keyTerms(text: string, limit: number): Array<[string, number]> {
  const sentences = (text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || []).map(s => s.trim());
  const freq = tf(tok(text));
  const scores = new Map<string, number>();

  for (const [term, count] of freq) {
    const spread = sentences.filter(s => s.toLowerCase().includes(term)).length;
    // Boost longer terms and terms distributed across multiple sentences
    scores.set(term, count * (1 + Math.log(1 + spread)) * (term.length > 6 ? 1.25 : 1));
  }

  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
}

/**
 * Generates cloze-style multiple choice questions based on key terms from the document text.
 */
export function generateQuiz(text: string, count: number = 5): QuizQuestion[] {
  const sentences = (text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [])
    .map(s => s.trim())
    .filter(s => s.split(' ').length >= 8);

  const topTerms = keyTerms(text, 30).map(([t]) => t);
  const termSet = new Set(topTerms);
  const usedTerms = new Set<string>();
  const questions: QuizQuestion[] = [];

  const candidates = sentences
    .map(sentence => {
      const tokens = tok(sentence).filter(t => termSet.has(t));
      const best = tokens.sort((a, b) => topTerms.indexOf(a) - topTerms.indexOf(b))[0];
      return { sentence, best, weight: tokens.length };
    })
    .filter((c): c is { sentence: string; best: string; weight: number } => Boolean(c.best))
    .sort((a, b) => b.weight - a.weight);

  for (const c of candidates) {
    if (questions.length >= count) break;
    if (usedTerms.has(c.best)) continue;

    const regex = new RegExp('\\b' + c.best.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\w*\\b', 'i');
    const match = c.sentence.match(regex);
    if (!match) continue;

    const answer = match[0];
    const root = answer.toLowerCase();
    const prompt = c.sentence.replace(regex, '\u0000');

    // Pick 3 sensible distractors from key terms
    const distractors = topTerms
      .slice(0, 20)
      .filter(t => t !== c.best && !c.sentence.toLowerCase().includes(t) && !(t.startsWith(root) || root.startsWith(t)))
      .sort((a, b) => Math.abs(a.length - answer.length) - Math.abs(b.length - answer.length))
      .slice(0, 3);

    if (distractors.length < 3) continue;

    const options = shuffle([answer, ...distractors]);
    questions.push({
      prompt,
      options,
      answerIndex: options.indexOf(answer)
    });
    usedTerms.add(c.best);
  }

  return questions;
}

/**
 * Formats a quiz with its questions and answer key into a downloadable text string.
 */
export function exportQuizText(quiz: QuizQuestion[], docName: string): string {
  if (!quiz.length) return '';
  let out = `LIGHTHOUSE QUIZ \u2014 ${docName}\n${'='.repeat(40)}\n\n`;

  quiz.forEach((q, i) => {
    out += `${i + 1}. ${q.prompt.replace('\u0000', '________')}\n`;
    q.options.forEach((opt, j) => {
      out += `   ${'ABCD'[j]}) ${opt}\n`;
    });
    out += '\n';
  });

  out += `\nANSWER KEY\n${'-'.repeat(20)}\n`;
  quiz.forEach((q, i) => {
    out += `${i + 1}. ${'ABCD'[q.answerIndex]} \u2014 ${q.options[q.answerIndex]}\n`;
  });

  return out;
}

/**
 * Triggers a local text file download in the browser without server interaction.
 */
export function downloadText(text: string, filename: string): void {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
