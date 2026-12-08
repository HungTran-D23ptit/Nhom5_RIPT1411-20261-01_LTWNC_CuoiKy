import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { PlaneDropdown } from 'app/pages/projects/components/PlaneDropdown';
import type { Evidence } from 'src/features/evidence/types';
import { Modal } from 'src/features/shared/components/Modal';
import { useApiMutation } from 'src/features/shared/hooks/useApiMutation';
import { createEvidenceFromDocument } from '../api';
import { useDocumentsProject } from '../context';
import type { ProjectDocument, UseAsEvidenceBody } from '../types';
import { MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH, validateTitle } from '../utils';

export interface UseAsEvidenceModalProps {
  open: boolean;
  document: ProjectDocument;
  onClose: () => void;
  onCreated: (evidence: Evidence) => void;
}

const USE_AS_EVIDENCE_ERRORS: Partial<Record<number, string>> = {
  409: 'Chính sách dự án không cho phép nộp minh chứng cho task này.',
  410: 'Đã quá hạn nộp minh chứng bổ sung sau khi task hoàn thành.',
  403: 'Bạn không có quyền dùng tài liệu làm minh chứng.',
};

const input =
  'w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-800 focus:border-indigo-400 focus:outline-none dark:border-slate-700 dark:bg-[#0b1220] dark:text-slate-100';

export function UseAsEvidenceModal({ open, document: doc, onClose, onCreated }: UseAsEvidenceModalProps) {
  const { projectId, tasks, requirements } = useDocumentsProject();
  const [title, setTitle] = useState(doc.title);
  const [description, setDescription] = useState(doc.description || '');
  const [taskId, setTaskId] = useState('');
  const [requirementIds, setRequirementIds] = useState<string[]>([]);
  const [titleError, setTitleError] = useState<string | undefined>();

  const mutation = useApiMutation<UseAsEvidenceBody, Evidence>(
    (body) => createEvidenceFromDocument(projectId, doc.id, body),
    {
      messages: USE_AS_EVIDENCE_ERRORS,
      onSuccess: (evidence) => {
        toast.success('Đã tạo minh chứng từ tài liệu');
        onCreated(evidence);
      },
    },
  );

  const close = () => {
    if (mutation.isPending) return;
    mutation.reset();
    onClose();
  };

  const toggleRequirement = (id: string) =>
    setRequirementIds((prev) => (prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const titleCheck = validateTitle(title);
    setTitleError(titleCheck.ok ? undefined : titleCheck.message);
    if (!titleCheck.ok) return;
    void mutation.mutate({
      title: title.trim(),
      description: description.trim() || undefined,
      taskId: taskId || undefined,
      requirementIds,
    });
  };

  return (
    <Modal
      open={open}
      onClose={close}
      size="lg"
      title="Dùng làm minh chứng"
      footer={
        <>
          <button type="button" onClick={close} className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100">
            Hủy
          </button>
          <button
            type="submit"
            form="use-as-evidence-form"
            disabled={mutation.isPending}
            className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {mutation.isPending ? 'Đang tạo…' : 'Tạo minh chứng'}
          </button>
        </>
      }
    >
      <form id="use-as-evidence-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <p className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
          Minh chứng sẽ tham chiếu phiên bản hiện tại của tài liệu <b>{doc.title}</b> (v{doc.version}).
        </p>
        <div>
          <label htmlFor="evidence-from-doc-title" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
            Tiêu đề minh chứng <span className="text-rose-500">*</span>
          </label>
          <input
            id="evidence-from-doc-title"
            value={title}
            maxLength={MAX_TITLE_LENGTH}
            onChange={(e) => setTitle(e.target.value)}
            className={input}
          />
          {titleError && <p className="mt-1 text-xs text-rose-600">{titleError}</p>}
        </div>
        <div>
          <label htmlFor="evidence-from-doc-desc" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
            Mô tả
          </label>
          <textarea
            id="evidence-from-doc-desc"
            value={description}
            maxLength={MAX_DESCRIPTION_LENGTH}
            rows={3}
            onChange={(e) => setDescription(e.target.value)}
            className={input}
          />
        </div>
        <div>
          <label htmlFor="evidence-from-doc-task" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
            Task
          </label>
          <PlaneDropdown
            id="evidence-from-doc-task"
            variant="select"
            position="top"
            value={taskId}
            onChange={(val) => setTaskId(val)}
            showSearch={tasks.length > 5}
            searchPlaceholder="Tìm task..."
            dropdownWidth="w-full"
            triggerClassName="rounded-md py-1.5 text-sm font-normal"
            options={[
              { value: '', label: 'Không gắn task' },
              ...tasks.map((t) => ({
                value: t.id,
                label: [t.code, t.title].filter(Boolean).join(' · '),
              })),
            ]}
          />
        </div>
        {requirements.length > 0 && (
          <fieldset>
            <legend className="mb-1 text-xs font-medium text-slate-700 dark:text-slate-200">Yêu cầu liên kết</legend>
            <div className="max-h-36 space-y-1 overflow-y-auto rounded-md border border-slate-200 p-2 dark:border-slate-700">
              {requirements.map((r) => (
                <label key={r.id} className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={requirementIds.includes(r.id)}
                    onChange={() => toggleRequirement(r.id)}
                  />
                  <span>
                    {r.code} · {r.title}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {mutation.error && (
          <p role="alert" className="text-xs text-rose-600">
            {mutation.error.message}
          </p>
        )}
      </form>
    </Modal>
  );
}
