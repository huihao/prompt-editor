import { beforeEach, describe, expect, it } from 'vitest';
import {
  AI_ROLE_LAST_USED_KEY,
  AI_ROLES_STORAGE_KEY,
  DEFAULT_AI_ROLES,
  buildRoleInstruction,
  composeRolePrompt,
  createAIRoleId,
  getAIRole,
  getAIRoles,
  getLastUsedAIRoleId,
  normalizeAIRoles,
  resetAIRoles,
  saveAIRoles,
  setLastUsedAIRole,
  type AIRole,
} from '../ai-roles';

const designer: AIRole = {
  id: 'designer',
  name: 'UI/UX Designer',
  description: 'Visual design and layout',
  prompt: 'Focus on hierarchy, typography and spacing.',
  builtin: true,
};

describe('AI roles', () => {
  beforeEach(() => localStorage.clear());

  it('returns built-in roles when nothing is stored', () => {
    expect(getAIRoles().map(role => role.id)).toEqual(DEFAULT_AI_ROLES.map(role => role.id));
    expect(getAIRoles().some(role => role.name === 'Frontend Engineer')).toBe(true);
    expect(getAIRoles().some(role => role.name === 'Backend Engineer')).toBe(true);
  });

  it('persists custom roles', () => {
    const custom: AIRole = {
      id: 'role-1',
      name: 'Tech Writer',
      description: 'Documentation',
      prompt: 'Write concise docs.',
    };
    saveAIRoles([...getAIRoles(), custom]);

    const stored = getAIRoles();
    expect(stored.some(role => role.id === 'role-1')).toBe(true);
    expect(getAIRole('role-1')?.name).toBe('Tech Writer');
  });

  it('normalizes malformed role lists', () => {
    expect(normalizeAIRoles(undefined).length).toBe(DEFAULT_AI_ROLES.length);
    expect(normalizeAIRoles([{ id: 'a', name: 3 }])).toEqual(DEFAULT_AI_ROLES.map(role => ({ ...role })));
    expect(normalizeAIRoles([]).length).toBe(DEFAULT_AI_ROLES.length);
  });

  it('drops duplicate ids and keeps the first occurrence', () => {
    const roles = normalizeAIRoles([
      { id: 'dup', name: 'First', description: '', prompt: '' },
      { id: 'dup', name: 'Second', description: '', prompt: '' },
    ]);
    expect(roles).toHaveLength(1);
    expect(roles[0].name).toBe('First');
  });

  it('creates unique ids for new roles', () => {
    const roles = [...getAIRoles(), { id: 'role-1', name: 'X', description: '', prompt: '' }];
    expect(createAIRoleId(roles)).not.toBe('role-1');
  });

  it('resets roles back to the built-in defaults', () => {
    saveAIRoles([{ id: 'only', name: 'Only', description: '', prompt: '' }]);
    resetAIRoles();
    expect(localStorage.getItem(AI_ROLES_STORAGE_KEY)).toBeNull();
    expect(getAIRoles().length).toBe(DEFAULT_AI_ROLES.length);
  });

  it('remembers the last used role', () => {
    setLastUsedAIRole('designer');
    expect(getLastUsedAIRoleId()).toBe('designer');
    expect(localStorage.getItem(AI_ROLE_LAST_USED_KEY)).toBe('designer');

    setLastUsedAIRole(null);
    expect(getLastUsedAIRoleId()).toBeNull();
  });

  it('builds a role instruction from name, description and prompt', () => {
    const instruction = buildRoleInstruction(designer);
    expect(instruction).toContain('UI/UX Designer');
    expect(instruction).toContain('Visual design and layout');
    expect(instruction).toContain('Focus on hierarchy');
  });

  it('leaves the base prompt untouched when no role is selected', () => {
    expect(buildRoleInstruction(null)).toBe('');
    expect(composeRolePrompt('base prompt', undefined)).toBe('base prompt');
  });

  it('appends the role instruction to the base prompt', () => {
    const composed = composeRolePrompt('base prompt', designer);
    expect(composed.startsWith('base prompt')).toBe(true);
    expect(composed).toContain('UI/UX Designer');
  });
});
