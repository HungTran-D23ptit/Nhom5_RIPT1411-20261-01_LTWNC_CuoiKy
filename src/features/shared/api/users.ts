import axios from 'utils/axios';

export interface UserSummary {
  id: string;
  name: string;
  email: string;
}

function asList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'object' || value === null) return [];
  const record = value as Record<string, unknown>;
  if (Array.isArray(record.items)) return record.items;
  if (Array.isArray(record.data)) return record.data;
  if (Array.isArray(record.users)) return record.users;
  return [];
}

function unwrapUsers(payload: unknown): UserSummary[] {
  const root = typeof payload === 'object' && payload !== null ? (payload as Record<string, unknown>) : {};
  const nested = root.data;
  const rows =
    asList(nested).length > 0
      ? asList(nested)
      : asList(root).length > 0
        ? asList(root)
        : asList(payload);

  return rows.flatMap((item) => {
    if (typeof item !== 'object' || item === null) return [];
    const row = item as Record<string, unknown>;
    const id = typeof row.id === 'string' ? row.id : typeof row._id === 'string' ? row._id : null;
    if (!id) return [];
    const email = typeof row.email === 'string' ? row.email : '';
    const fromEmail = email.split('@')[0]?.trim() || '';
    const name =
      (typeof row.name === 'string' && row.name.trim()) ||
      [row.firstName, row.lastName]
        .filter((part): part is string => typeof part === 'string' && part.trim().length > 0)
        .join(' ')
        .trim() ||
      fromEmail ||
      id;
    return [{ id, name, email }];
  });
}

/** Admin-only directory used to show submitter names. Members get an empty map and fall back to "Bạn"/email. */
export async function fetchUserDirectory(signal?: AbortSignal): Promise<Map<string, string>> {
  try {
    const { data } = await axios.get<unknown>('/api/admin/user', {
      params: { limit: 100, page: 1 },
      signal,
      skipToast: true,
    });
    return new Map(unwrapUsers(data).map((user) => [user.id, user.name]));
  } catch {
    return new Map();
  }
}
