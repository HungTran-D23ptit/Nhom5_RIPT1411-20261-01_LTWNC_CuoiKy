import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { PlaneDropdown } from 'app/pages/projects/components/PlaneDropdown';
import { Modal } from 'src/features/shared/components/Modal';
import { useApiMutation } from 'src/features/shared/hooks/useApiMutation';
import { submitEvidence } from '../api';
import { useEvidenceProject } from '../context';
import type { Evidence, SubmitEvidenceBody } from '../types';
import { MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH, validateEvidenceFile, validateEvidenceUrl, validateTitle } from '../utils';
import { PolicyNotice } from './PolicyNotice';
import { SourceInput, emptySource, type SourceValue } from './SourceInput';

export interface SubmitEvidenceModalProps {
  open: boolean;
  onClose: () => void;
  onSubmitted: (evidence: Evidence) => void;
  defaultTaskId?: string;
}

export const SUBMIT_ERROR_MESSAGES: Partial<Record<number, string>> = {
  409: 'Chính sách dự án yêu cầu nộp minh chứng trước khi task được duyệt — task này đã hoàn thành nên không thể nộp thêm.',
  410: 'Đã quá hạn nộp minh chứng bổ sung sau khi task hoàn thành.',
  403: 'Bạn không có quyền nộp minh chứng trong dự án này.',
};

const input =
  'w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-800 focus:border-indigo-400 focus:outline-none dark:border-slate-700 dark:bg-[#0b1220] dark:text-slate-100';

export function SubmitEvidenceModal({ open, onClose, onSubmitted, defaultTaskId = '' }: SubmitEvidenceModalProps) {
  const { projectId, tasks, requirements } = useEvidenceProject();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [taskId, setTaskId] = useState(defaultTaskId);
  const [requirementIds, setRequirementIds] = useState<string[]>([]);
  const [source, setSource] = useState<SourceValue>(emptySource());
  const [errors, setErrors] = useState<{ title?: string; source?: string }>({});

  const mutation = useApiMutation<SubmitEvidenceBody, Evidence>((body) => submitEvidence(projectId, body), {
    messages: SUBMIT_ERROR_MESSAGES,
    onSuccess: (evidence) => {
      toast.success('Đã nộp minh chứng');
      reset();
      onSubmitted(evidence);
    },
  });

  function reset() {
    setTitle('');
    setDescription('');
    setTaskId(defaultTaskId);
    setRequirementIds([]);
    setSource(emptySource());
    setErrors({});
    mutation.reset();
  }

  const close = () => {
    if (mutation.isPending) return;
    reset();
    onClose();
  };

  const toggleRequirement = (id: string) =>
    setRequirementIds((prev) => (prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const titleCheck = validateTitle(title);
    const sourceCheck = source.kind === 'FILE' ? validateEvidenceFile(source.file) : validateEvidenceUrl(source.url);
    const nextErrors = {
      title: titleCheck.ok ? undefined : titleCheck.message,
      source: sourceCheck.ok ? undefined : sourceCheck.message,
    };
    setErrors(nextErrors);
    if (!titleCheck.ok || !sourceCheck.ok) return;

    const meta = {
      title: title.trim(),
      description: description.trim() || undefined,
      taskId: taskId || undefined,
      requirementIds,
    };
    void mutation.mutate(
      source.kind === 'FILE' && source.file
        ? { kind: 'FILE', file: source.file, ...meta }
        : { kind: 'LINK', url: source.url.trim(), ...meta },
    );
  };

  return (
    <Modal
      open={open}
      onClose={close}
      size="lg"
      title="Nộp minh chứng"
      footer={
        <>
          <button type="button" onClick={close} className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100">
            Hủy
          </button>
          <button
            type="submit"
            form="submit-evidence-form"
            disabled={mutation.isPending}
            className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {mutation.isPending ? 'Đang nộp…' : 'Nộp minh chứng'}
          </button>
        </>
      }
    >
      <form id="submit-evidence-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <PolicyNotice />
        <div>
          <label htmlFor="evidence-title" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
            Tiêu đề <span className="text-rose-500">*</span>
          </label>
          <input
            id="evidence-title"
            value={title}
            maxLength={MAX_TITLE_LENGTH}
            onChange={(event) => setTitle(event.target.value)}
            className={input}
            placeholder="Ví dụ: Biên bản họp sprint 3"
          />
          {errors.title && (
            <p role="alert" className="mt-1 text-xs text-rose-600">
              {errors.title}
            </p>
          )}
        </div>
        <SourceInput value={source} onChange={setSource} error={errors.source} disabled={mutation.isPending} />
        <div>
          <label htmlFor="evidence-description" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
            Mô tả
          </label>
          <textarea
            id="evidence-description"
            rows={3}
            value={description}
            maxLength={MAX_DESCRIPTION_LENGTH}
            onChange={(event) => setDescription(event.target.value)}
            className={input}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="evidence-task" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
              Gắn với task
            </label>
            <PlaneDropdown
              id="evidence-task"
              variant="select"
              position="top"
              value={taskId}
              onChange={(val) => setTaskId(val)}
              showSearch={tasks.length > 5}
              searchPlaceholder="Tìm task..."
              dropdownWidth="w-full"
              triggerClassName="rounded-md py-1.5 text-sm font-normal"
              options={[
                { value: '', label: '— Không gắn task —' },
                ...tasks.map((task) => ({
                  value: task.id,
                  label: [task.code, task.title].filter(Boolean).join(' · '),
                })),
              ]}
            />
          </div>
          <div>
            <span className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">Yêu cầu liên quan</span>
            {requirements.length === 0 ? (
              <p className="text-xs text-slate-400">Dự án chưa có yêu cầu nào.</p>
            ) : (
              <div className="max-h-32 space-y-1 overflow-y-auto rounded-md border border-slate-200 p-2 dark:border-slate-700">
                {requirements.map((req) => (
                  <label key={req.id} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={requirementIds.includes(req.id)}
                      onChange={() => toggleRequirement(req.id)}
                    />
                    <span className="truncate">
                      {req.code} · {req.title}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
        {mutation.error && (
          <p role="alert" className="rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            {mutation.error.message}
          </p>
        )}
      </form>
    </Modal>
  );
}
