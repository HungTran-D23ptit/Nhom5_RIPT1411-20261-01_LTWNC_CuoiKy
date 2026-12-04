import { useState, type FormEvent } from 'react';
import { useApiMutation } from 'src/features/shared/hooks/useApiMutation';
import { replaceEvidence, updateEvidence } from '../api';
import type { Evidence, ReplaceEvidenceBody, UpdateEvidenceBody } from '../types';
import { MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH, validateEvidenceFile, validateEvidenceUrl, validateTitle } from '../utils';
import { SourceInput, emptySource, type SourceValue } from './SourceInput';

export type RevisionMode = 'edit' | 'replace';

export interface RevisionFormProps {
  mode: RevisionMode;
  projectId: string;
  evidence: Evidence;
  onDone: (result: Evidence) => void;
  onCancel: () => void;
}

const input =
  'w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-800 dark:border-slate-700 dark:bg-[#0b1220] dark:text-slate-100';

/** Builds the minimal PATCH / replacement payload; returns null when nothing changed (BE answers 400). */
export function buildRevisionBody(
  mode: RevisionMode,
  evidence: Pick<Evidence, 'title' | 'description'>,
  draft: { title: string; description: string; source: SourceValue },
): UpdateEvidenceBody | null {
  const body: UpdateEvidenceBody = {};
  const title = draft.title.trim();
  const description = draft.description.trim();
  if (title !== evidence.title) body.title = title;
  if (description !== (evidence.description ?? '')) body.description = description;
  if (draft.source.kind === 'FILE' && draft.source.file) body.file = draft.source.file;
  if (draft.source.kind === 'LINK' && draft.source.url.trim()) body.url = draft.source.url.trim();
  if (mode === 'replace') return body.file || body.url ? body : null;
  return Object.keys(body).length > 0 ? body : null;
}

export function RevisionForm({ mode, projectId, evidence, onDone, onCancel }: RevisionFormProps) {
  const [title, setTitle] = useState(evidence.title);
  const [description, setDescription] = useState(evidence.description ?? '');
  const [source, setSource] = useState<SourceValue>(emptySource(evidence.type));
  const [formError, setFormError] = useState<string | null>(null);

  const mutation = useApiMutation<UpdateEvidenceBody, Evidence>(
    (body) =>
      mode === 'edit'
        ? updateEvidence(projectId, evidence.id, body)
        : replaceEvidence(projectId, evidence.id, body as ReplaceEvidenceBody),
    {
      messages: {
        409:
          mode === 'edit'
            ? 'Minh chứng đã được xử lý nên không thể sửa nữa. Vui lòng tải lại.'
            : 'Chỉ thay thế được minh chứng đã xác nhận. Vui lòng tải lại.',
        410: 'Đã quá hạn nộp minh chứng bổ sung.',
      },
      onSuccess: onDone,
    },
  );

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const titleCheck = validateTitle(title);
    if (!titleCheck.ok) return setFormError(titleCheck.message);
    const hasNewFile = source.kind === 'FILE' && source.file;
    const hasNewUrl = source.kind === 'LINK' && source.url.trim();
    if (mode === 'replace' && !hasNewFile && !hasNewUrl) {
      return setFormError('Thay thế cần một tệp hoặc liên kết mới');
    }
    const sourceCheck = hasNewFile ? validateEvidenceFile(source.file) : hasNewUrl ? validateEvidenceUrl(source.url) : { ok: true as const };
    if (!sourceCheck.ok) return setFormError(sourceCheck.message);
    const body = buildRevisionBody(mode, evidence, { title, description, source });
    if (!body) return setFormError('Bạn chưa thay đổi thông tin nào');
    setFormError(null);
    void mutation.mutate(body);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3 dark:border-indigo-500/30 dark:bg-indigo-500/5" noValidate>
      <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
        {mode === 'edit' ? 'Sửa minh chứng' : 'Thay thế minh chứng đã xác nhận'}
      </p>
      {mode === 'edit' ? (
        <p className="text-[11px] text-slate-500">Sau khi lưu, phiên bản cũ được đưa vào lịch sử và minh chứng quay về trạng thái Chờ duyệt.</p>
      ) : (
        <p className="text-[11px] text-slate-500">
          Hệ thống tạo minh chứng mới (Chờ duyệt) và đánh dấu bản hiện tại là Đã thay thế. Hãy ghi lý do thay thế trong phần mô tả.
        </p>
      )}
      <div>
        <label htmlFor="revision-title" className="mb-1 block text-xs font-medium">
          Tiêu đề
        </label>
        <input id="revision-title" value={title} maxLength={MAX_TITLE_LENGTH} onChange={(e) => setTitle(e.target.value)} className={input} />
      </div>
      <div>
        <label htmlFor="revision-description" className="mb-1 block text-xs font-medium">
          {mode === 'replace' ? 'Mô tả / lý do thay thế' : 'Mô tả'}
        </label>
        <textarea
          id="revision-description"
          rows={3}
          value={description}
          maxLength={MAX_DESCRIPTION_LENGTH}
          onChange={(e) => setDescription(e.target.value)}
          className={input}
        />
      </div>
      <SourceInput value={source} onChange={setSource} optional={mode === 'edit'} disabled={mutation.isPending} />
      {(formError || mutation.error) && (
        <p role="alert" className="text-xs text-rose-600">
          {formError ?? mutation.error?.message}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100">
          Hủy
        </button>
        <button
          type="submit"
          disabled={mutation.isPending}
          className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {mutation.isPending ? 'Đang lưu…' : mode === 'edit' ? 'Lưu thay đổi' : 'Gửi bản thay thế'}
        </button>
      </div>
    </form>
  );
}
