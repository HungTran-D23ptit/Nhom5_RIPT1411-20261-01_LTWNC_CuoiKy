import { ArrowDownTrayIcon, PencilSquareIcon, TrashIcon } from '@heroicons/react/24/outline';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import { EvidenceStatusBadge } from 'src/features/evidence/components/EvidenceStatusBadge';
import { evidenceCode, STATUS_LABELS } from 'src/features/evidence/utils';
import type { Evidence } from 'src/features/evidence/types';
import { Modal } from 'src/features/shared/components/Modal';
import { RoleGate } from 'src/features/shared/components/RoleGate';
import { useApiMutation } from 'src/features/shared/hooks/useApiMutation';
import { getErrorMessage, isAbortError } from 'src/features/shared/types/api';
import {
  deleteDocument,
  downloadDocumentFile,
  getDocument,
  listDocumentEvidence,
  updateDocument,
} from '../api';
import { useDocumentsProject } from '../context';
import type { DocumentAction, ProjectDocument, UpdateDocumentBody } from '../types';
import {
  DOCUMENT_FILE_ACCEPT,
  MAX_DESCRIPTION_LENGTH,
  MAX_TITLE_LENGTH,
  activeEvidenceLockMessage,
  canPerform,
  documentCode,
  formatBytes,
  formatDateTime,
  hasActiveEvidenceRefs,
  lockReason,
  mimeLabel,
  parseTagsInput,
  validateDocumentFile,
  validateTags,
  validateTitle,
} from '../utils';
import { UseAsEvidenceModal } from './UseAsEvidenceModal';

export interface DocumentDetailDrawerProps {
  documentId: string | null;
  onClose: () => void;
  onChanged: () => void;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-2 text-xs">
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 break-words text-slate-800 dark:text-slate-100">{children}</dd>
    </div>
  );
}

const actionBtn =
  'inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800';

const input =
  'w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-800 focus:border-indigo-400 focus:outline-none dark:border-slate-700 dark:bg-[#0b1220] dark:text-slate-100';

export function DocumentDetailDrawer({ documentId, onClose, onChanged }: DocumentDetailDrawerProps) {
  const { projectId, role, userId, userLabel } = useDocumentsProject();
  const [doc, setDoc] = useState<ProjectDocument | null>(null);
  const [refs, setRefs] = useState<Evidence[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [useAsEvidenceOpen, setUseAsEvidenceOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editTagsRaw, setEditTagsRaw] = useState('');
  const [editFile, setEditFile] = useState<File | null>(null);
  const [editErrors, setEditErrors] = useState<{ title?: string; file?: string; tags?: string }>({});

  useEffect(() => {
    setEditing(false);
    setConfirmDelete(false);
    setUseAsEvidenceOpen(false);
    setEditFile(null);
    if (!documentId) {
      setDoc(null);
      setRefs([]);
      return undefined;
    }
    const controller = new AbortController();
    setDoc(null);
    setRefs([]);
    setLoadError(null);
    Promise.all([
      getDocument(projectId, documentId, controller.signal),
      listDocumentEvidence(projectId, documentId, controller.signal),
    ])
      .then(([document, evidence]) => {
        if (controller.signal.aborted) return;
        setDoc(document);
        setRefs(evidence);
        setEditTitle(document.title);
        setEditDescription(document.description || '');
        setEditTagsRaw(document.tags.join(', '));
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted && !isAbortError(error)) setLoadError(getErrorMessage(error));
      });
    return () => controller.abort();
  }, [projectId, documentId]);

  const update = useApiMutation<UpdateDocumentBody, ProjectDocument>(
    (body) => updateDocument(projectId, documentId ?? '', body),
    {
      messages: {
        403: 'Bạn không có quyền sửa tài liệu này.',
        409: 'Tệp đang được dùng làm minh chứng hoạt động — hãy tải tài liệu mới thay vì thay thế tệp.',
      },
      onSuccess: (result) => {
        toast.success('Đã cập nhật tài liệu');
        setDoc(result);
        setEditing(false);
        setEditFile(null);
        onChanged();
      },
    },
  );

  const remove = useApiMutation<void, void>(() => deleteDocument(projectId, documentId ?? ''), {
    messages: {
      403: 'Bạn không có quyền xóa tài liệu này.',
      409: 'Tài liệu đang được dùng làm minh chứng hoạt động nên không thể xóa.',
    },
    onSuccess: () => {
      toast.success('Đã xóa tài liệu');
      setConfirmDelete(false);
      onChanged();
      onClose();
    },
  });

  const ctx = { role, userId };
  const gate = (action: DocumentAction) =>
    doc
      ? { allowed: canPerform(action, doc, ctx), reason: lockReason(action, doc, ctx) }
      : { allowed: false, reason: null };

  const activeLocked = hasActiveEvidenceRefs(refs);
  const activeCount = refs.filter((item) => item.status === 'SUBMITTED' || item.status === 'NEEDS_SUPPLEMENT' || item.status === 'APPROVED').length;

  const download = async () => {
    if (!doc) return;
    setDownloading(true);
    try {
      await downloadDocumentFile(projectId, doc);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Không tải được tệp'));
    } finally {
      setDownloading(false);
    }
  };

  const submitEdit = (event: FormEvent) => {
    event.preventDefault();
    const tags = parseTagsInput(editTagsRaw);
    const titleCheck = validateTitle(editTitle);
    const tagsCheck = validateTags(tags);
    const fileCheck = editFile ? validateDocumentFile(editFile) : ({ ok: true } as const);
    const nextErrors = {
      title: titleCheck.ok ? undefined : titleCheck.message,
      tags: tagsCheck.ok ? undefined : tagsCheck.message,
      file: fileCheck.ok ? undefined : fileCheck.message,
    };
    setEditErrors(nextErrors);
    if (!titleCheck.ok || !tagsCheck.ok || !fileCheck.ok) return;
    if (editFile && activeLocked) {
      setEditErrors((prev) => ({
        ...prev,
        file: 'Không thể thay tệp khi tài liệu đang được minh chứng hoạt động tham chiếu.',
      }));
      return;
    }
    void update.mutate({
      title: editTitle.trim(),
      description: editDescription,
      tags,
      file: editFile ?? undefined,
    });
  };

  const title = doc ? (
    <span className="flex flex-wrap items-center gap-2">
      <span className="font-mono text-[11px] text-slate-400">{documentCode(doc.id)}</span>
      <span className="truncate">{doc.title}</span>
      {doc.version > 1 && <span className="text-[11px] text-slate-400">v{doc.version}</span>}
    </span>
  ) : (
    'Chi tiết tài liệu'
  );

  return (
    <>
      <Modal open={documentId !== null} onClose={onClose} variant="drawer" size="lg" title={title}>
        {loadError && (
          <p role="alert" className="text-sm text-rose-600">
            {loadError}
          </p>
        )}
        {!doc && !loadError && <p className="text-sm text-slate-400">Đang tải…</p>}
        {doc && (
          <div className="space-y-5">
            {activeLocked && (
              <div role="status" className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                {activeEvidenceLockMessage(activeCount)}
              </div>
            )}

            {editing ? (
              <form onSubmit={submitEdit} className="space-y-3" noValidate>
                <div>
                  <label htmlFor="edit-doc-title" className="mb-1 block text-xs font-medium">
                    Tiêu đề
                  </label>
                  <input
                    id="edit-doc-title"
                    value={editTitle}
                    maxLength={MAX_TITLE_LENGTH}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className={input}
                  />
                  {editErrors.title && <p className="mt-1 text-xs text-rose-600">{editErrors.title}</p>}
                </div>
                <div>
                  <label htmlFor="edit-doc-desc" className="mb-1 block text-xs font-medium">
                    Mô tả
                  </label>
                  <textarea
                    id="edit-doc-desc"
                    value={editDescription}
                    maxLength={MAX_DESCRIPTION_LENGTH}
                    rows={3}
                    onChange={(e) => setEditDescription(e.target.value)}
                    className={input}
                  />
                </div>
                <div>
                  <label htmlFor="edit-doc-tags" className="mb-1 block text-xs font-medium">
                    Thẻ
                  </label>
                  <input
                    id="edit-doc-tags"
                    value={editTagsRaw}
                    onChange={(e) => setEditTagsRaw(e.target.value)}
                    className={input}
                  />
                  {editErrors.tags && <p className="mt-1 text-xs text-rose-600">{editErrors.tags}</p>}
                </div>
                <div>
                  <label htmlFor="edit-doc-file" className="mb-1 block text-xs font-medium">
                    Thay tệp (tuỳ chọn)
                  </label>
                  <input
                    id="edit-doc-file"
                    type="file"
                    accept={DOCUMENT_FILE_ACCEPT}
                    disabled={activeLocked}
                    title={activeLocked ? 'Không thể thay tệp khi đang có minh chứng hoạt động' : undefined}
                    onChange={(e) => setEditFile(e.target.files?.[0] ?? null)}
                    className="block w-full text-xs"
                  />
                  {editErrors.file && <p className="mt-1 text-xs text-rose-600">{editErrors.file}</p>}
                </div>
                {update.error && (
                  <p role="alert" className="text-xs text-rose-600">
                    {update.error.message}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setEditing(false)} className={actionBtn}>
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={update.isPending}
                    className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {update.isPending ? 'Đang lưu…' : 'Lưu'}
                  </button>
                </div>
              </form>
            ) : (
              <dl className="space-y-1.5">
                <Row label="Tệp">
                  {doc.originalName} · {formatBytes(doc.sizeBytes)} · {mimeLabel(doc.mimeType)}
                </Row>
                <Row label="Người tải">{userLabel(doc.uploadedBy)}</Row>
                <Row label="Tải lên">{formatDateTime(doc.createdAt)}</Row>
                <Row label="Cập nhật">{formatDateTime(doc.updatedAt)}</Row>
                <Row label="Phiên bản">v{doc.version}</Row>
                <Row label="Thẻ">{doc.tags.length ? doc.tags.join(', ') : '—'}</Row>
                {doc.description && (
                  <Row label="Mô tả">
                    <span className="whitespace-pre-wrap">{doc.description}</span>
                  </Row>
                )}
              </dl>
            )}

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={download} disabled={downloading || !gate('download').allowed} className={actionBtn}>
                <ArrowDownTrayIcon className="h-4 w-4" />
                {downloading ? 'Đang tải…' : 'Tải xuống'}
              </button>
              <RoleGate role={role} allow={['OWNER', 'MEMBER']}>
                {({ allowed, reason }) => (
                  <button
                    type="button"
                    disabled={!allowed || !gate('useAsEvidence').allowed}
                    title={reason ?? undefined}
                    onClick={() => setUseAsEvidenceOpen(true)}
                    className={actionBtn}
                  >
                    Dùng làm minh chứng
                  </button>
                )}
              </RoleGate>
              <RoleGate role={role} allow={['OWNER', 'MEMBER']}>
                {({ allowed, reason }) => {
                  const canEdit = allowed && gate('edit').allowed;
                  return (
                    <button
                      type="button"
                      disabled={!canEdit || editing}
                      title={!canEdit ? gate('edit').reason ?? reason ?? undefined : undefined}
                      onClick={() => setEditing(true)}
                      className={actionBtn}
                    >
                      <PencilSquareIcon className="h-4 w-4" /> Sửa
                    </button>
                  );
                }}
              </RoleGate>
              <RoleGate role={role} allow={['OWNER', 'MEMBER']}>
                {({ allowed, reason }) => {
                  const canDelete = allowed && gate('delete').allowed && !activeLocked;
                  const deleteTitle = activeLocked
                    ? activeEvidenceLockMessage(activeCount)
                    : !canDelete
                      ? gate('delete').reason ?? reason ?? undefined
                      : undefined;
                  return (
                    <button
                      type="button"
                      disabled={!canDelete}
                      title={deleteTitle}
                      onClick={() => setConfirmDelete(true)}
                      className={`${actionBtn} border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300`}
                    >
                      <TrashIcon className="h-4 w-4" /> Xóa
                    </button>
                  );
                }}
              </RoleGate>
            </div>

            {confirmDelete && (
              <div className="rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-500/10 dark:text-rose-300">
                <p className="font-medium">Xóa tài liệu này khỏi kho?</p>
                <p className="mt-1">Thao tác không thể hoàn tác.</p>
                {remove.error && <p className="mt-1">{remove.error.message}</p>}
                <div className="mt-2 flex justify-end gap-2">
                  <button type="button" onClick={() => setConfirmDelete(false)} className={actionBtn}>
                    Hủy
                  </button>
                  <button
                    type="button"
                    disabled={remove.isPending}
                    onClick={() => void remove.mutate()}
                    className="rounded-md bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                  >
                    {remove.isPending ? 'Đang xóa…' : 'Xác nhận xóa'}
                  </button>
                </div>
              </div>
            )}

            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Minh chứng tham chiếu ({refs.length})
              </h3>
              {refs.length === 0 ? (
                <p className="text-xs text-slate-400">Chưa có minh chứng nào dùng tài liệu này.</p>
              ) : (
                <ul className="space-y-2">
                  {refs.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-[10px] text-slate-400">{evidenceCode(item.id)}</span>
                        <span className="ml-2 font-medium text-slate-800 dark:text-slate-100">{item.title}</span>
                        <span className="ml-2 text-slate-400" title={STATUS_LABELS[item.status]}>
                          v{item.documentVersion ?? item.version}
                        </span>
                      </div>
                      <EvidenceStatusBadge status={item.status} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {doc.history.length > 0 && (
              <section>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Lịch sử phiên bản</h3>
                <ol className="space-y-2 border-l border-slate-200 pl-3 dark:border-slate-700">
                  {doc.history
                    .slice()
                    .reverse()
                    .map((rev) => (
                      <li key={`${rev.version}-${rev.changedAt}`} className="text-xs text-slate-600 dark:text-slate-300">
                        <div className="font-medium text-slate-800 dark:text-slate-100">
                          v{rev.version} · {rev.title}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {rev.originalName} · {formatBytes(rev.sizeBytes)} · {userLabel(rev.changedBy)} ·{' '}
                          {formatDateTime(rev.changedAt)}
                        </div>
                      </li>
                    ))}
                </ol>
              </section>
            )}
          </div>
        )}
      </Modal>

      {doc && useAsEvidenceOpen && (
        <UseAsEvidenceModal
          open={useAsEvidenceOpen}
          document={doc}
          onClose={() => setUseAsEvidenceOpen(false)}
          onCreated={() => {
            setUseAsEvidenceOpen(false);
            listDocumentEvidence(projectId, doc.id)
              .then(setRefs)
              .catch(() => undefined);
            onChanged();
          }}
        />
      )}
    </>
  );
}
