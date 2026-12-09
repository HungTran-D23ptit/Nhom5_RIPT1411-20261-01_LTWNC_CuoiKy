import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { EvidenceProjectProvider } from 'src/features/evidence/context';
import type { Evidence } from 'src/features/evidence/types';
import type { Paginated } from 'src/features/shared/types/api';
import type { ProjectRole } from 'src/features/shared/types/project';

export const PROJECT_ID = 'proj-1';
export const OWNER_ID = 'user-owner-000001';
export const MEMBER_ID = 'user-member-00002';

export function makeEvidence(overrides: Partial<Evidence> = {}): Evidence {
  return {
    id: '665f00000000000000abc123',
    projectId: PROJECT_ID,
    taskId: null,
    requirementIds: [],
    title: 'Biên bản họp sprint 3',
    description: null,
    type: 'LINK',
    url: 'https://drive.google.com/file/1',
    originalName: null,
    mimeType: null,
    sizeBytes: null,
    createdBy: MEMBER_ID,
    status: 'SUBMITTED',
    reviewComment: null,
    reviewedBy: null,
    reviewedAt: null,
    replacementOf: null,
    replacedBy: null,
    version: 1,
    history: [],
    createdAt: '2026-11-20T08:00:00.000Z',
    updatedAt: '2026-11-20T08:00:00.000Z',
    ...overrides,
  };
}

export function page<T>(items: T[], total = items.length, pageNo = 1, limit = 20): Paginated<T> {
  return { items, meta: { total, page: pageNo, limit, totalPages: Math.ceil(total / limit) } };
}

export function renderInProject(
  ui: ReactElement,
  { role = 'MEMBER', userId = MEMBER_ID }: { role?: ProjectRole; userId?: string } = {},
): RenderResult {
  return render(
    <MemoryRouter>
      <EvidenceProjectProvider projectId={PROJECT_ID} role={role} userId={userId}>
        {ui}
      </EvidenceProjectProvider>
    </MemoryRouter>,
  );
}
