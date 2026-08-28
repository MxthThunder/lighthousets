export const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Streams generation from local Ollama endpoint strictly conditioned on retrieved passage.
 */
export async function ollama(
  question: string,
  passage: string,
  onToken: (token: string) => void
): Promise<void> {
  const prompt =
`You are Lighthouse, a document assistant. Answer the question using ONLY the passage below.
Quote its wording where you can. If the passage does not answer it, say so plainly.
Keep the answer to two or three sentences.

PASSAGE:
${passage}

QUESTION: ${question}

ANSWER:`;

  const res = await fetch('http://localhost:11434/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'mistral', prompt, stream: true })
  });

  if (!res.ok) throw new Error('ollama ' + res.status);
  const reader = res.body?.getReader();
  if (!reader) throw new Error('No readable stream from Ollama');

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const json = JSON.parse(line);
        if (json.response) onToken(json.response);
      } catch {
        // ignore incomplete JSON chunk
      }
    }
  }
}

/**
 * Streams a raw conversational prompt to local Ollama (used in freeform Chat mode).
 */
export async function ollamaRaw(
  prompt: string,
  onToken: (token: string) => void
): Promise<void> {
  const res = await fetch('http://localhost:11434/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'mistral', prompt, stream: true })
  });

  if (!res.ok) throw new Error('ollama ' + res.status);
  const reader = res.body?.getReader();
  if (!reader) throw new Error('No readable stream from Ollama');

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const json = JSON.parse(line);
        if (json.response) onToken(json.response);
      } catch {
        // ignore incomplete chunk
      }
    }
  }
}

/**
 * Fallback grounded answer formulation when no local LLM is available.
 */
export function groundedAnswer(passageText: string): { lead: string; quote: string } {
  return {
    lead: 'The author explains that ',
    quote: passageText.replace(/^A /, 'a ')
  };
}

/**
 * Highlighting utility: Wraps verbatim phrases from the source with glowing highlight styles.
 */
export function gild(element: HTMLElement, sourceText: string): void {
  const sentences = sourceText
    .split(/(?<=[.;\u2014])\s+/)
    .map(s => s.trim())
    .filter(s => s.length > 18);

  let html = element.textContent || '';
  for (const s of sentences) {
    const esc = s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    html = html.replace(new RegExp(esc, 'i'), m => `<span class="carried">${m}</span>`);
  }
  element.innerHTML = html;
}

/**
 * Types text segment-by-segment into a target element with a cursor.
 */
export function typeInto(
  el: HTMLElement,
  segments: Array<{ text: string; carried: boolean }>,
  done?: () => void,
  live?: () => boolean
): void {
  el.innerHTML = '';
  const caret = document.createElement('span');
  caret.className = 'caret';
  el.appendChild(caret);

  let segIdx = 0;
  let charIdx = 0;
  let node: HTMLElement | null = null;

  function step() {
    if (live && !live()) {
      caret.remove();
      return;
    }
    if (segIdx >= segments.length) {
      caret.remove();
      if (done) done();
      return;
    }

    const seg = segments[segIdx];
    if (!node) {
      node = document.createElement('span');
      if (seg.carried) node.className = 'carried';
      el.insertBefore(node, caret);
    }

    node.textContent = seg.text.slice(0, ++charIdx);
    if (charIdx >= seg.text.length) {
      segIdx++;
      charIdx = 0;
      node = null;
    }

    setTimeout(step, seg.carried ? 15 : 11);
  }

  step();
}
