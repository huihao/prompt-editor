import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountAIRoleSettingsPanel } from '../ai-role-settings';
import { getAIRoles, AI_ROLES_STORAGE_KEY } from '../ai-roles';

describe('AI role settings panel', () => {
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  function mount() {
    const container = document.createElement('div');
    document.body.appendChild(container);
    mountAIRoleSettingsPanel(container);
    return container;
  }

  it('lists the built-in roles and lets one be selected', () => {
    const container = mount();
    const items = container.querySelectorAll('[data-role-id]');
    expect(items.length).toBeGreaterThanOrEqual(5);

    container.querySelector<HTMLButtonElement>('[data-role-id="frontend"]')!.click();
    expect(container.querySelector<HTMLInputElement>('#ai-role-name')!.value).toBe('Frontend Engineer');
  });

  it('creates a custom role with an editable prompt', () => {
    const container = mount();
    container.querySelector<HTMLButtonElement>('#ai-role-add')!.click();

    const name = container.querySelector<HTMLInputElement>('#ai-role-name')!;
    name.value = 'Tech Writer';
    name.dispatchEvent(new Event('input', { bubbles: true }));

    const prompt = container.querySelector<HTMLTextAreaElement>('#ai-role-prompt')!;
    prompt.value = 'Write concise documentation.';
    prompt.dispatchEvent(new Event('input', { bubbles: true }));

    container.querySelector<HTMLButtonElement>('#ai-role-save-btn')!.click();

    const stored = JSON.parse(localStorage.getItem(AI_ROLES_STORAGE_KEY)!);
    expect(stored.some((role: { name: string }) => role.name === 'Tech Writer')).toBe(true);
  });

  it('deletes a custom role', () => {
    const container = mount();
    container.querySelector<HTMLButtonElement>('#ai-role-add')!.click();
    container.querySelector<HTMLButtonElement>('#ai-role-delete')!.click();

    const ids = container.querySelectorAll('[data-role-id]');
    expect(ids.length).toBe(getAIRoles().length);
  });
});
