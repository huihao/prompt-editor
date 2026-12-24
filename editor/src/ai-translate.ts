// One-button AI translation to English — replaces the selection or full document in place (undoable via ⌘Z)

import type { EditorView } from '@codemirror/view';
import { streamAIText } from './ai-service';
import { isAIConfigured } from './ai-config';
import { getAIPrompt } from './ai-prompts';
import { showSettings } from './settings-ui';
import { t } from './i18n';

export interface TranslateTarget {
  from: number;
  to: number;
  content: string;
}

let activeTranslateController: AbortController | null = null;

export function getTranslateTarget(view: EditorView): TranslateTarget {
  const selection = view.state.selection.main;
  const from = selection.empty ? 0 : selection.from;
  const to = selection.empty ? view.state.doc.length : selection.to;
  const content = view.state.doc.sliceString(from, to);
  return { from, to, content };
}

export function translateToEnglish(view: EditorView): void {
  if (activeTranslateController) {
    showTranslateToast(t('Translation already in progress...'));
    return;
  }

  const target = getTranslateTarget(view);
  const content = target.content.trim();
  if (!content) {
    showTranslateToast(t('Write something first before translating.'));
    return;
  }

  if (!isAIConfigured()) {
    showSettings('ai');
    return;
  }

  let accumulated = '';
  let settled = false;
  setTranslateButtonBusy(true);
  showTranslateToast(t('Translating to English...'));

  const finish = () => {
    settled = true;
    activeTranslateController = null;
    setTranslateButtonBusy(false);
  };

  const controller = streamAIText(
    [
      { role: 'system', content: getAIPrompt('translate') },
      { role: 'user', content },
    ],
    (chunk) => {
      accumulated += chunk;
    },
    () => {
      finish();
      const translated = accumulated.trim();
      if (!translated) {
        showTranslateToast(t('Translation returned empty text.'));
        return;
      }

      if (view.state.doc.sliceString(target.from, target.to) !== target.content) {
        showTranslateToast(t('Editor changed during translation. Original text kept.'));
        return;
      }

      view.dispatch({
        changes: { from: target.from, to: target.to, insert: translated },
        selection: { anchor: target.from + translated.length },
      });
      view.focus();
      showTranslateToast(t('✓ Translated to English'));
    },
    (err) => {
      finish();
      showTranslateToast(`✗ ${err.message}`);
    },
    undefined,
    { feature: 'translate' },
  );

  if (!settled) {
    activeTranslateController = controller;
  }
}

function setTranslateButtonBusy(busy: boolean): void {
  const button = document.getElementById('btn-ai-translate') as HTMLButtonElement | null;
  if (!button) return;
  button.disabled = busy;
  button.classList.toggle('is-loading', busy);
  button.setAttribute('aria-busy', String(busy));
}

function showTranslateToast(msg: string): void {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2200);
}
