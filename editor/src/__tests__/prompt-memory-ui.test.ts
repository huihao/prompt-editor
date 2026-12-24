import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bridge } from '../bridge';
import { initPromptMemoryUI } from '../prompt-memory-ui';

beforeEach(() => {
  document.body.innerHTML = '<button id="btn-prompt-memory"></button><div id="prompt-memory-root"></div><div id="history-list"></div>';
});

describe('prompt memory UI', () => {
  it('opens the modal when the toolbar button is clicked', () => {
    initPromptMemoryUI({ detectDirectories: vi.fn(async () => []) } as any);
    document.getElementById('btn-prompt-memory')!.click();
    expect(document.querySelector('.prompt-memory-modal')).not.toBeNull();
  });

  it('renders detected directories as checked when selected', async () => {
    initPromptMemoryUI({
      detectDirectories: vi.fn(async () => [
        { id: 'd', agent: 'codex', path: '/tmp/codex', isDetected: true, exists: true, selected: true },
      ]),
    } as any);

    document.getElementById('btn-prompt-memory')!.click();
    await new Promise(resolve => setTimeout(resolve, 0));

    const checkbox = document.querySelector<HTMLInputElement>('.prompt-memory-directory input[type="checkbox"]')!;
    expect(checkbox.checked).toBe(true);
  });

  it('saves selected result entries to favorites', async () => {
    const controller = {
      detectDirectories: vi.fn(async () => []),
      startScan: vi.fn(),
      items: [{ id: 'i', content: 'new prompt', agents: ['codex'], sourceDirectories: [], selected: true }],
      saveSelectedToFavorites: vi.fn(async () => ({ inserted: 1, skipped: 0 })),
    };
    initPromptMemoryUI(controller as any);

    window.dispatchEvent(new CustomEvent('prompt-memory:open'));
    (window as any).__promptMemoryRenderResults();
    document.querySelector<HTMLButtonElement>('[data-action="save-selected"]')!.click();
    await Promise.resolve();

    expect(controller.saveSelectedToFavorites).toHaveBeenCalled();
  });

  it('refreshes results when scan updates arrive', async () => {
    const controller = {
      detectDirectories: vi.fn(async () => []),
      items: [] as any[],
    };
    initPromptMemoryUI(controller as any);

    window.dispatchEvent(new CustomEvent('prompt-memory:open'));
    await new Promise(resolve => setTimeout(resolve, 0));

    controller.items.push({ id: 'i', content: 'prompt from callback', agents: ['codex'], sourceDirectories: [] });
    window.dispatchEvent(new CustomEvent('prompt-memory:update'));

    expect(document.querySelector('.prompt-memory-result-content')?.textContent).toBe('prompt from callback');
  });

  it('shows cancel while scanning and cancels when closed', async () => {
    const controller = {
      detectDirectories: vi.fn(async () => []),
      cancelScan: vi.fn(),
      items: [],
      progress: [{ scanId: 's', directoryId: 'codex:/tmp', status: 'scanning', filesRead: 0, extracted: 2, skipped: 0 }],
      isScanning: true,
    };
    initPromptMemoryUI(controller as any);

    window.dispatchEvent(new CustomEvent('prompt-memory:open'));
    await new Promise(resolve => setTimeout(resolve, 0));
    window.dispatchEvent(new CustomEvent('prompt-memory:update'));

    expect(document.querySelector<HTMLButtonElement>('[data-action="cancel-scan"]')?.hidden).toBe(false);
    expect(document.querySelector('[data-role="progress"]')?.textContent).toContain('codex:/tmp');

    document.querySelector<HTMLButtonElement>('[data-action="close"]')!.click();
    expect(controller.cancelScan).toHaveBeenCalled();
  });

  it('groups scan results by project directory', async () => {
    const controller = {
      detectDirectories: vi.fn(async () => []),
      items: [
        { id: 'a', content: 'prompt alpha', agents: ['codex'], sourceDirectories: [], projectDirectory: '/work/project-a' },
        { id: 'b', content: 'prompt beta', agents: ['codex'], sourceDirectories: [], projectDirectory: '/work/project-b' },
        { id: 'c', content: 'prompt orphan', agents: ['codex'], sourceDirectories: [] },
      ],
    };
    initPromptMemoryUI(controller as any);

    window.dispatchEvent(new CustomEvent('prompt-memory:open'));
    await new Promise(resolve => setTimeout(resolve, 0));
    window.dispatchEvent(new CustomEvent('prompt-memory:update'));

    const headers = [...document.querySelectorAll('.prompt-memory-group-name')].map(el => el.textContent);
    expect(headers).toEqual(['project-a', 'project-b', 'Unknown Project']);

    const toggle = document.querySelector<HTMLInputElement>('[data-role="group-by-project"]')!;
    toggle.checked = false;
    toggle.dispatchEvent(new Event('change'));
    expect(document.querySelector('.prompt-memory-group-name')).toBeNull();
  });

  it('copies a single prompt from its row copy button', async () => {
    const copySpy = vi.spyOn(bridge, 'copyToClipboard').mockResolvedValue(true);
    const controller = {
      detectDirectories: vi.fn(async () => []),
      items: [{ id: 'a', content: 'single prompt', agents: ['codex'], sourceDirectories: [] }],
    };
    initPromptMemoryUI(controller as any);

    window.dispatchEvent(new CustomEvent('prompt-memory:open'));
    await new Promise(resolve => setTimeout(resolve, 0));
    window.dispatchEvent(new CustomEvent('prompt-memory:update'));

    document.querySelector<HTMLButtonElement>('.prompt-memory-copy')!.click();
    await vi.waitFor(() => expect(copySpy).toHaveBeenCalledWith('single prompt'));
    copySpy.mockRestore();
  });

  it('copies all selected prompts joined together', async () => {
    const copySpy = vi.spyOn(bridge, 'copyToClipboard').mockResolvedValue(true);
    const controller = {
      detectDirectories: vi.fn(async () => []),
      items: [
        { id: 'a', content: 'first', agents: ['codex'], sourceDirectories: [], selected: true },
        { id: 'b', content: 'second', agents: ['codex'], sourceDirectories: [], selected: true },
        { id: 'c', content: 'not selected', agents: ['codex'], sourceDirectories: [] },
      ],
    };
    initPromptMemoryUI(controller as any);

    window.dispatchEvent(new CustomEvent('prompt-memory:open'));
    await new Promise(resolve => setTimeout(resolve, 0));
    window.dispatchEvent(new CustomEvent('prompt-memory:update'));

    const button = document.querySelector<HTMLButtonElement>('[data-action="copy-selected"]')!;
    expect(button.disabled).toBe(false);
    button.click();
    await vi.waitFor(() => expect(copySpy).toHaveBeenCalledWith('first\n\n---\n\nsecond'));
    copySpy.mockRestore();
  });
});
