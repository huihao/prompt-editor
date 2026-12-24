// Role management settings panel — create, edit and delete AI roles.

import {
  createAIRoleId,
  getAIRoles,
  resetAIRoles,
  saveAIRoles,
  type AIRole,
} from './ai-roles';

export interface AIRoleSettingsPanelOptions {
  onSave?: () => void;
  onCancel?: () => void;
}

export function mountAIRoleSettingsPanel(
  container: HTMLElement,
  options: AIRoleSettingsPanelOptions = {},
): void {
  let roles: AIRole[] = getAIRoles();
  let selectedId = roles[0]?.id ?? '';

  container.innerHTML = `
    <div class="ai-settings-body role-settings-tab">
      <section class="ai-role-settings">
        <div class="ai-role-layout">
          <aside class="ai-role-sidebar">
            <div class="ai-role-list" id="ai-role-list" role="listbox" aria-label="Roles"></div>
            <button id="ai-role-add" type="button" class="ai-btn-secondary">+ New Role</button>
            <button id="ai-role-reset" type="button" class="ai-btn-secondary">Reset to defaults</button>
          </aside>
          <div class="ai-role-detail" id="ai-role-detail"></div>
        </div>
      </section>
    </div>
    <div class="ai-settings-footer">
      <div style="flex:1"></div>
      <button id="ai-role-cancel-btn" class="ai-btn-secondary">Cancel</button>
      <button id="ai-role-save-btn" class="ai-btn-primary">Save</button>
    </div>
  `;

  const listEl = container.querySelector<HTMLElement>('#ai-role-list')!;
  const detailEl = container.querySelector<HTMLElement>('#ai-role-detail')!;

  function selectedRole(): AIRole | undefined {
    return roles.find(role => role.id === selectedId);
  }

  function renderList(): void {
    listEl.innerHTML = roles.map(role => `
      <button type="button" class="ai-role-item${role.id === selectedId ? ' active' : ''}" data-role-id="${role.id}" role="option" aria-selected="${role.id === selectedId}">
        <span class="ai-role-item-name">${escapeHtml(role.name)}</span>
        ${role.description ? `<span class="ai-role-item-desc">${escapeHtml(role.description)}</span>` : ''}
      </button>
    `).join('');

    listEl.querySelectorAll<HTMLButtonElement>('[data-role-id]').forEach(button => {
      button.addEventListener('click', () => {
        selectedId = button.dataset.roleId || '';
        renderList();
        renderDetail();
      });
    });
  }

  function renderDetail(): void {
    const role = selectedRole();
    if (!role) {
      detailEl.innerHTML = '<div class="ai-role-empty">Select a role to edit it.</div>';
      return;
    }

    detailEl.innerHTML = `
      <div class="ai-role-editor">
        <div class="ai-role-field">
          <label for="ai-role-name">Name</label>
          <input type="text" id="ai-role-name" value="${escapeHtml(role.name)}" />
        </div>
        <div class="ai-role-field">
          <label for="ai-role-description">Description</label>
          <input type="text" id="ai-role-description" value="${escapeHtml(role.description)}" />
        </div>
        <div class="ai-role-field">
          <label for="ai-role-prompt">Role prompt</label>
          <textarea id="ai-role-prompt" placeholder="Describe how this role should approach and expand prompts."></textarea>
        </div>
        <div class="ai-role-actions">
          <button type="button" id="ai-role-delete" class="ai-btn-secondary danger">Delete Role</button>
          <span class="ai-role-meta">${role.builtin ? 'Built-in role' : 'Custom role'} · ID: ${escapeHtml(role.id)}</span>
        </div>
      </div>
    `;

    const nameInput = detailEl.querySelector<HTMLInputElement>('#ai-role-name')!;
    const descriptionInput = detailEl.querySelector<HTMLInputElement>('#ai-role-description')!;
    const promptInput = detailEl.querySelector<HTMLTextAreaElement>('#ai-role-prompt')!;

    promptInput.value = role.prompt;

    nameInput.addEventListener('input', () => {
      role.name = nameInput.value;
      renderList();
    });
    descriptionInput.addEventListener('input', () => {
      role.description = descriptionInput.value;
      renderList();
    });
    promptInput.addEventListener('input', () => {
      role.prompt = promptInput.value;
    });

    detailEl.querySelector<HTMLButtonElement>('#ai-role-delete')!.addEventListener('click', () => {
      if (roles.length <= 1) {
        window.alert('Keep at least one role.');
        return;
      }
      roles = roles.filter(item => item.id !== role.id);
      selectedId = roles[0]?.id ?? '';
      renderList();
      renderDetail();
    });
  }

  container.querySelector<HTMLButtonElement>('#ai-role-add')!.addEventListener('click', () => {
    const role: AIRole = {
      id: createAIRoleId(roles),
      name: 'New Role',
      description: '',
      prompt: '',
    };
    roles = [...roles, role];
    selectedId = role.id;
    renderList();
    renderDetail();
    detailEl.querySelector<HTMLInputElement>('#ai-role-name')?.focus();
  });

  container.querySelector<HTMLButtonElement>('#ai-role-reset')!.addEventListener('click', () => {
    if (!window.confirm('Reset all roles to the built-in defaults? Custom roles will be removed.')) return;
    roles = resetAIRoles();
    selectedId = roles[0]?.id ?? '';
    renderList();
    renderDetail();
  });

  container.querySelector<HTMLButtonElement>('#ai-role-save-btn')!.addEventListener('click', () => {
    const saved = saveAIRoles(roles);
    roles = saved;
    renderList();
    renderDetail();
    options.onSave?.();
  });

  container.querySelector<HTMLButtonElement>('#ai-role-cancel-btn')!
    .addEventListener('click', () => options.onCancel?.());

  renderList();
  renderDetail();
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
