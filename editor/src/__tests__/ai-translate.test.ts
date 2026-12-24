import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { getTranslateTarget, translateToEnglish } from '../ai-translate';

const streamAITextMock = vi.fn();
const isAIConfiguredMock = vi.fn(() => true);
const showSettingsMock = vi.fn();
const getAIPromptMock = vi.fn((feature: string) => `custom ${feature}`);

vi.mock('../ai-service', () => ({
  streamAIText: (...args: unknown[]) => streamAITextMock(...args),
}));

vi.mock('../ai-config', () => ({
  isAIConfigured: () => isAIConfiguredMock(),
}));

vi.mock('../ai-prompts', () => ({
  getAIPrompt: (feature: string) => getAIPromptMock(feature),
}));

vi.mock('../settings-ui', () => ({
  showSettings: (...args: unknown[]) => showSettingsMock(...args),
}));

function createView(doc: string, selectionFrom = doc.length, selectionTo = doc.length): EditorView {
  const state = EditorState.create({
    doc,
    selection: { anchor: selectionFrom, head: selectionTo },
  });
  const parent = document.createElement('div');
  document.body.appendChild(parent);
  return new EditorView({ state, parent });
}

describe('one-button translate to English', () => {
  beforeEach(() => {
    document.body.innerHTML = '<button id="btn-ai-translate"></button><div id="toast"></div>';
    streamAITextMock.mockReset();
    isAIConfiguredMock.mockReset();
    isAIConfiguredMock.mockReturnValue(true);
    showSettingsMock.mockReset();
    getAIPromptMock.mockClear();
  });

  it('targets the full document when nothing is selected', () => {
    const view = createView('你好世界');
    expect(getTranslateTarget(view)).toEqual({ from: 0, to: 4, content: '你好世界' });
  });

  it('targets only the selected range when text is selected', () => {
    const view = createView('prefix 你好 suffix', 7, 9);
    expect(getTranslateTarget(view)).toEqual({ from: 7, to: 9, content: '你好' });
  });

  it('translates immediately and replaces the full document in place', () => {
    streamAITextMock.mockImplementation((_messages, onChunk, onDone) => {
      onChunk('Hello, ');
      onChunk('world!');
      onDone({ inputTokens: 10, outputTokens: 5 });
      return new AbortController();
    });

    const view = createView('你好，世界！');
    translateToEnglish(view);

    expect(streamAITextMock).toHaveBeenCalledOnce();
    expect(streamAITextMock.mock.calls[0][0]).toEqual([
      { role: 'system', content: 'custom translate' },
      { role: 'user', content: '你好，世界！' },
    ]);
    expect(streamAITextMock.mock.calls[0][5]).toEqual({ feature: 'translate' });
    expect(view.state.doc.toString()).toBe('Hello, world!');
    expect(document.getElementById('toast')?.textContent).toBe('✓ Translated to English');
    expect(document.querySelector<HTMLButtonElement>('#btn-ai-translate')?.disabled).toBe(false);
  });

  it('replaces only the selected range when translating a selection', () => {
    streamAITextMock.mockImplementation((_messages, onChunk, onDone) => {
      onChunk('Hello');
      onDone();
      return new AbortController();
    });

    const view = createView('prefix 你好 suffix', 7, 9);
    translateToEnglish(view);

    expect(view.state.doc.toString()).toBe('prefix Hello suffix');
  });

  it('opens AI settings when no provider is configured', () => {
    isAIConfiguredMock.mockReturnValue(false);
    const view = createView('你好');

    translateToEnglish(view);

    expect(showSettingsMock).toHaveBeenCalledWith('ai');
    expect(streamAITextMock).not.toHaveBeenCalled();
  });

  it('shows a toast and skips AI call for empty text', () => {
    const view = createView('   ');

    translateToEnglish(view);

    expect(streamAITextMock).not.toHaveBeenCalled();
    expect(document.getElementById('toast')?.textContent).toBe('Write something first before translating.');
  });

  it('keeps the original text if the editor changed while translating', () => {
    let doneCallback: (() => void) | undefined;
    let chunkCallback: ((chunk: string) => void) | undefined;
    streamAITextMock.mockImplementation((_messages, onChunk, onDone) => {
      chunkCallback = onChunk;
      doneCallback = onDone;
      return new AbortController();
    });

    const view = createView('你好');
    translateToEnglish(view);
    expect(document.querySelector<HTMLButtonElement>('#btn-ai-translate')?.disabled).toBe(true);

    view.dispatch({ changes: { from: 0, to: 2, insert: '已修改' } });
    chunkCallback?.('Hello');
    doneCallback?.();

    expect(view.state.doc.toString()).toBe('已修改');
    expect(document.querySelector<HTMLButtonElement>('#btn-ai-translate')?.disabled).toBe(false);
    expect(document.getElementById('toast')?.textContent).toBe('Editor changed during translation. Original text kept.');
  });

  it('restores button state and shows an error toast on failure', () => {
    streamAITextMock.mockImplementation((_messages, _onChunk, _onDone, onError) => {
      onError(new Error('Network error'));
      return new AbortController();
    });

    const view = createView('你好');
    translateToEnglish(view);

    expect(view.state.doc.toString()).toBe('你好');
    expect(document.querySelector<HTMLButtonElement>('#btn-ai-translate')?.disabled).toBe(false);
    expect(document.getElementById('toast')?.textContent).toBe('✗ Network error');
  });
});
