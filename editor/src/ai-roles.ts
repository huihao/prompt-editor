// AI Roles — reusable personas that steer prompt enhancement from a specific viewpoint.

export interface AIRole {
  id: string;
  name: string;
  /** One-line summary shown in the role list. */
  description: string;
  /** Role-specific system prompt appended when this role is active. */
  prompt: string;
  /** Built-in roles can be edited but are restored by "Reset to defaults". */
  builtin?: boolean;
}

export const AI_ROLES_STORAGE_KEY = 'promptEditor:aiRoles:v1';
export const AI_ROLE_LAST_USED_KEY = 'promptEditor:aiRole:lastUsed';

export const DEFAULT_AI_ROLES: readonly AIRole[] = [
  {
    id: 'designer',
    name: 'UI/UX Designer',
    description: 'Visual design, layout, typography and user flow',
    prompt: `You are a senior UI/UX designer.
Focus on visual hierarchy, layout structure, typography, color, spacing, component states and accessibility.
Expand the prompt with concrete design decisions: screen structure, interaction details, responsive behavior and edge cases.
Keep the wording practical and design-oriented.`,
    builtin: true,
  },
  {
    id: 'frontend',
    name: 'Frontend Engineer',
    description: 'Web UI implementation, component structure and performance',
    prompt: `You are a senior frontend engineer.
Focus on component breakdown, state management, rendering strategy, browser APIs, accessibility and performance.
Expand the prompt with concrete implementation hints: file/folder structure, key props and events, data flow and build concerns.
Keep the wording practical and code-oriented.`,
    builtin: true,
  },
  {
    id: 'backend',
    name: 'Backend Engineer',
    description: 'APIs, data models, reliability and operations',
    prompt: `You are a senior backend engineer.
Focus on API contracts, data modeling, consistency, error handling, concurrency, security and observability.
Expand the prompt with concrete engineering decisions: endpoints, payloads, storage choices, failure modes and rollout steps.
Keep the wording practical and system-oriented.`,
    builtin: true,
  },
  {
    id: 'product',
    name: 'Product Manager',
    description: 'Requirements, scope, acceptance criteria and edge cases',
    prompt: `You are an experienced product manager.
Focus on user problem, goals, non-goals, scope, user stories, acceptance criteria and edge cases.
Expand the prompt with concrete product decisions: target users, priorities, constraints and measurable outcomes.
Keep the wording clear and business-oriented.`,
    builtin: true,
  },
  {
    id: 'qa',
    name: 'QA Engineer',
    description: 'Test strategy, coverage and reproducible verification',
    prompt: `You are a senior QA engineer.
Focus on test strategy, coverage, reproducible steps, environment needs and defect risk.
Expand the prompt with concrete verification details: scenarios, test data, expected results and regression risks.
Keep the wording precise and verifiable.`,
    builtin: true,
  },
];

function isAIRole(value: unknown): value is AIRole {
  if (!value || typeof value !== 'object') return false;
  const role = value as Partial<AIRole>;
  return typeof role.id === 'string'
    && role.id.length > 0
    && typeof role.name === 'string'
    && typeof role.description === 'string'
    && typeof role.prompt === 'string';
}

export function normalizeAIRoles(value: unknown): AIRole[] {
  if (!Array.isArray(value)) return DEFAULT_AI_ROLES.map(role => ({ ...role }));
  const seen = new Set<string>();
  const roles: AIRole[] = [];
  for (const entry of value) {
    if (!isAIRole(entry) || seen.has(entry.id)) continue;
    seen.add(entry.id);
    roles.push({
      id: entry.id,
      name: entry.name.trim() || entry.id,
      description: entry.description,
      prompt: entry.prompt,
      builtin: Boolean(entry.builtin),
    });
  }
  return roles.length > 0 ? roles : DEFAULT_AI_ROLES.map(role => ({ ...role }));
}

export function getAIRoles(): AIRole[] {
  try {
    const raw = localStorage.getItem(AI_ROLES_STORAGE_KEY);
    if (!raw) return DEFAULT_AI_ROLES.map(role => ({ ...role }));
    return normalizeAIRoles(JSON.parse(raw));
  } catch {
    return DEFAULT_AI_ROLES.map(role => ({ ...role }));
  }
}

export function saveAIRoles(roles: AIRole[]): AIRole[] {
  const normalized = normalizeAIRoles(roles);
  localStorage.setItem(AI_ROLES_STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
}

export function resetAIRoles(): AIRole[] {
  localStorage.removeItem(AI_ROLES_STORAGE_KEY);
  return DEFAULT_AI_ROLES.map(role => ({ ...role }));
}

export function getAIRole(id: string | null | undefined): AIRole | undefined {
  if (!id) return undefined;
  return getAIRoles().find(role => role.id === id);
}

export function createAIRoleId(existing: AIRole[] = getAIRoles()): string {
  let sequence = existing.length + 1;
  const taken = new Set(existing.map(role => role.id));
  while (taken.has(`role-${sequence}`)) sequence += 1;
  return `role-${sequence}`;
}

/** Persist the role used for the next enhancement so the choice survives restarts. */
export function setLastUsedAIRole(id: string | null): void {
  if (id) localStorage.setItem(AI_ROLE_LAST_USED_KEY, id);
  else localStorage.removeItem(AI_ROLE_LAST_USED_KEY);
}

export function getLastUsedAIRoleId(): string | null {
  try {
    return localStorage.getItem(AI_ROLE_LAST_USED_KEY);
  } catch {
    return null;
  }
}

/**
 * Build the role instruction block appended to a feature system prompt.
 * Returns an empty string when no role is selected so the base prompt stays untouched.
 */
export function buildRoleInstruction(role: AIRole | null | undefined): string {
  if (!role) return '';
  const name = role.name.trim();
  const description = role.description.trim();
  const prompt = role.prompt.trim();
  const parts = [`Role: ${name || 'Custom role'}`];
  if (description) parts.push(description);
  if (prompt) parts.push(prompt);
  parts.push(
    `Write the improved prompt from this role's point of view: use the vocabulary, priorities and concerns of a ${name || 'custom role'}.`,
  );
  return parts.join('\n');
}

/** Append the role instruction to a feature system prompt. */
export function composeRolePrompt(basePrompt: string, role: AIRole | null | undefined): string {
  const instruction = buildRoleInstruction(role);
  if (!instruction) return basePrompt;
  return `${basePrompt}\n\n---\n${instruction}`;
}
