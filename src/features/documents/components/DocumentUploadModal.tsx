import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Modal } from 'src/features/shared/components/Modal';
import { useApiMutation } from 'src/features/shared/hooks/useApiMutation';
import { uploadDocument } from '../api';
import { useDocumentsProject } from '../context';
import type { ProjectDocument, UploadDocumentBody } from '../types';
import {
  DOCUMENT_FILE_ACCEPT,
  MAX_DESCRIPTION_LENGTH,
  MAX_TITLE_LENGTH,
  parseTagsInput,
  validateDocumentFile,
  validateTags,
  validateTitle,
} from '../utils';

export interface DocumentUploadModalProps {
  open: boolean;
  onClose: () => void;
  onUploaded: (document: ProjectDocument) => void;
}

export const UPLOAD_ERROR_MESSAGES: Partial<Record<number, string>> = {
  400: 'Tệp thiếu hoặc định dạng không được hỗ trợ.',
  403: 'Bạn không có quyền tải tài liệu lên dự án này.',
};

const input =
  'w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-800 focus:border-indigo-400 focus:outline-none dark:border-slate-700 dark:bg-[#0b1220] dark:text-slate-100';

export function DocumentUploadModal({ open, onClose, onUploaded }: DocumentUploadModalProps) {
  const { projectId } = useDocumentsProject();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<{ title?: string; file?: string; tags?: string }>({});

  const mutation = useApiMutation<UploadDocumentBody, ProjectDocument>((body) => uploadDocument(projectId, body), {
    messages: UPLOAD_ERROR_MESSAGES,
    onSuccess: (doc) => {
      toast.success('Đã tải tài liệu lên kho');
      reset();
      onUploaded(doc);
    },
  });

  function reset() {
    setTitle('');
    setDescription('');
    setTagsRaw('');
    setFile(null);
    setErrors({});
    mutation.reset();
  }

  const close = () => {
    if (mutation.isPending) return;
    reset();
    onClose();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const tags = parseTagsInput(tagsRaw);
    const titleCheck = validateTitle(title);
    const fileCheck = validateDocumentFile(file);
    const tagsCheck = validateTags(tags);
    const nextErrors = {
      title: titleCheck.ok ? undefined : titleCheck.message,
      file: fileCheck.ok ? undefined : fileCheck.message,
      tags: tagsCheck.ok ? undefined : tagsCheck.message,
    };
    setErrors(nextErrors);
    if (!titleCheck.ok || !fileCheck.ok || !tagsCheck.ok || !file) return;

    void mutation.mutate({
      title: title.trim(),
      description: description.trim() || undefined,
      tags: tags.length ? tags : undefined,
      file,
    });
  };

  return (
    <Modal
      open={open}
      onClose={close}
      size="lg"
      title="Tải tài liệu lên"
      footer={
        <>
          <button type="button" onClick={close} className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100">
            Hủy
          </button>
          <button
            type="submit"
            form="upload-document-form"
            disabled={mutation.isPending}
            className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {mutation.isPending ? 'Đang tải…' : 'Tải lên'}
          </button>
        </>
      }
    >
      <form id="upload-document-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <p className="text-xs text-slate-500">
          Tối đa 10 MB. Định dạng: PDF, JPG, PNG, DOCX, XLSX, PPTX, ZIP, TXT.
        </p>
        <div>
          <label htmlFor="document-title" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
            Tiêu đề <span className="text-rose-500">*</span>
          </label>
          <input
            id="document-title"
            value={title}
            maxLength={MAX_TITLE_LENGTH}
            onChange={(e) => setTitle(e.target.value)}
            className={input}
          />
          {errors.title && <p className="mt-1 text-xs text-rose-600">{errors.title}</p>}
        </div>
        <div>
          <label htmlFor="document-description" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
            Mô tả
          </label>
          <textarea
            id="document-description"
            value={description}
            maxLength={MAX_DESCRIPTION_LENGTH}
            rows={3}
            onChange={(e) => setDescription(e.target.value)}
            className={input}
          />
        </div>
        <div>
          <label htmlFor="document-tags" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
            Thẻ (phân tách bằng dấu phẩy)
          </label>
          <input
            id="document-tags"
            value={tagsRaw}
            onChange={(e) => setTagsRaw(e.target.value)}
            placeholder="design, sprint-1"
            className={input}
          />
          {errors.tags && <p className="mt-1 text-xs text-rose-600">{errors.tags}</p>}
        </div>
        <div>
          <label htmlFor="document-file" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
            Tệp <span className="text-rose-500">*</span>
          </label>
          <input
            id="document-file"
            type="file"
            accept={DOCUMENT_FILE_ACCEPT}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700"
          />
          {file && <p className="mt-1 text-[11px] text-slate-500">{file.name}</p>}
          {errors.file && <p className="mt-1 text-xs text-rose-600">{errors.file}</p>}
        </div>
        {mutation.error && (
          <p role="alert" className="text-xs text-rose-600">
            {mutation.error.message}
          </p>
        )}
      </form>
    </Modal>
  );
}
