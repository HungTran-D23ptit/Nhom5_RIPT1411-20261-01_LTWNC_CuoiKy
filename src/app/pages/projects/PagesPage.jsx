import { useState } from 'react';
import { useProject } from './context/ProjectContext';
import { PlaneConfirmModal } from './components/PlaneConfirmModal';

export default function PagesPage() {
  const { pages, createPage, updatePage, deletePage, currentUser } = useProject();
  const [activeTab, setActiveTab] = useState('all');
  const [searchDoc, setSearchDoc] = useState('');
  const [selectedPageId, setSelectedPageId] = useState(() => (pages.length > 0 ? pages[0].id : null));
  const [isEditing, setIsEditing] = useState(false);
  const [confirmDeletePage, setConfirmDeletePage] = useState(null);

  const selectedPage = pages.find((p) => p.id === selectedPageId) || pages[0];

  const filteredPages = pages.filter((p) => {
    const matchesSearch =
      p.title.toLowerCase().includes(searchDoc.toLowerCase()) ||
      (p.content && p.content.toLowerCase().includes(searchDoc.toLowerCase()));

    if (!matchesSearch) return false;

    if (activeTab === 'favorites') return p.isFavorite;
    if (activeTab === 'my') return p.authorId === currentUser.id;
    if (activeTab === 'private') return p.access === 'private';
    return true;
  });

  const handleAddNewPage = () => {
    const newDoc = createPage({
      title: 'Tài liệu kỹ thuật mới',
      content: '# Bắt đầu soạn thảo\n\nNhập nội dung tài liệu dự án tại đây...',
      icon: '📄',
      access: 'public',
    });
    setSelectedPageId(newDoc.id);
    setIsEditing(true);
  };

  return (
    <div className="h-full flex flex-col bg-[#f8fafc] dark:bg-[#0c111d] overflow-hidden select-none">
      <div className="h-12 border-b border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#0c111d] px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
              activeTab === 'all'
                ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                : 'text-[#64748b] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white'
            }`}
          >
            Tất cả ({pages.length})
          </button>
          <button
            onClick={() => setActiveTab('favorites')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
              activeTab === 'favorites'
                ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                : 'text-[#64748b] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white'
            }`}
          >
            Yêu thích ({pages.filter((p) => p.isFavorite).length})
          </button>
          <button
            onClick={() => setActiveTab('my')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
              activeTab === 'my'
                ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                : 'text-[#64748b] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white'
            }`}
          >
            Của tôi ({pages.filter((p) => p.authorId === currentUser.id).length})
          </button>
          <button
            onClick={() => setActiveTab('private')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
              activeTab === 'private'
                ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                : 'text-[#64748b] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white'
            }`}
          >
            Riêng tư ({pages.filter((p) => p.access === 'private').length})
          </button>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <input
              type="text"
              value={searchDoc}
              onChange={(e) => setSearchDoc(e.target.value)}
              placeholder="Tìm kiếm tài liệu..."
              className="w-48 h-8 rounded-lg border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] pl-8 pr-3 text-xs text-[#0f172a] dark:text-[#f8fafc] placeholder-[#94a3b8] focus:border-[#3f76ff] focus:outline-hidden transition-colors"
            />
            <svg
              className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[#94a3b8]"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                clipRule="evenodd"
              />
            </svg>
          </div>

          <button
            onClick={handleAddNewPage}
            className="h-8 px-3 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"
                clipRule="evenodd"
              />
            </svg>
            <span>Tạo trang mới</span>
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        <div className="w-72 shrink-0 border-r border-[#e2e8f0] bg-white dark:border-[#1e293b] dark:bg-[#0c111d] flex flex-col">
          <div className="p-3 border-b border-[#e2e8f0] dark:border-[#1e293b] text-[11px] font-bold uppercase tracking-wider text-[#94a3b8] flex items-center justify-between">
            <span>Danh mục ({filteredPages.length})</span>
            <span
              onClick={handleAddNewPage}
              className="hover:text-[#0f172a] dark:hover:text-white cursor-pointer"
            >
              +
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredPages.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#94a3b8]">
                Không tìm thấy tài liệu phù hợp
              </div>
            ) : (
              filteredPages.map((p) => {
                const isSelected = selectedPage && selectedPage.id === p.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => setSelectedPageId(p.id)}
                    className={`group p-2.5 rounded-lg flex items-start gap-2.5 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                        : 'hover:bg-[#f1f5f9] dark:hover:bg-[#131b2e] text-[#334155] dark:text-[#cbd5e1]'
                    }`}
                  >
                    <span className="text-base shrink-0 select-none mt-0.5">{p.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold truncate block">{p.title}</span>
                        {p.isFavorite && <span className="text-[#f59e0b] text-xs">★</span>}
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-[#94a3b8] mt-1">
                        <span>{p.authorName}</span>
                        <span>•</span>
                        <span>{new Date(p.updatedAt).toLocaleDateString('vi-VN')}</span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="flex-1 bg-white dark:bg-[#0c111d] flex flex-col overflow-y-auto">
          {selectedPage ? (
            <div className="max-w-4xl w-full mx-auto p-8 flex flex-col flex-1">
              <div className="flex items-center justify-between pb-6 border-b border-[#e2e8f0] dark:border-[#1e293b]">
                <div className="flex items-center gap-3">
                  <span className="text-3xl select-none">{selectedPage.icon}</span>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#f1f5f9] dark:bg-[#1e293b] text-[#64748b] dark:text-[#94a3b8] uppercase tracking-wider">
                        {selectedPage.access === 'public' ? 'Công khai' : 'Riêng tư'}
                      </span>
                      {selectedPage.isLocked && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#ef4444]/10 text-[#ef4444]">
                          Đã khoá
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[#94a3b8] mt-1 block">
                      Tạo bởi {selectedPage.authorName} · Cập nhật{' '}
                      {new Date(selectedPage.updatedAt).toLocaleString('vi-VN')}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      updatePage(selectedPage.id, { isFavorite: !selectedPage.isFavorite })
                    }
                    className={`h-8 px-2.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                      selectedPage.isFavorite
                        ? 'bg-[#fef3c7] text-[#b45309] border-[#fde68a] dark:bg-[#78350f]/30 dark:text-[#fde68a] dark:border-[#b45309]'
                        : 'bg-white dark:bg-[#131b2e] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b]'
                    }`}
                  >
                    <span>★</span>
                    <span>{selectedPage.isFavorite ? 'Đã yêu thích' : 'Yêu thích'}</span>
                  </button>

                  <button
                    onClick={() =>
                      updatePage(selectedPage.id, { isLocked: !selectedPage.isLocked })
                    }
                    className="h-8 px-2.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-white dark:bg-[#131b2e] text-xs font-semibold text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] cursor-pointer transition-colors"
                  >
                    {selectedPage.isLocked ? 'Mở khoá' : 'Khoá trang'}
                  </button>

                  <button
                    onClick={() => setConfirmDeletePage(selectedPage)}
                    className="h-8 px-2.5 rounded-lg border border-[#ef4444]/20 text-[#ef4444] bg-[#ef4444]/5 hover:bg-[#ef4444]/15 text-xs font-semibold cursor-pointer transition-colors"
                  >
                    Xoá
                  </button>
                </div>
              </div>

              <div className="pt-6 pb-4">
                <input
                  type="text"
                  disabled={selectedPage.isLocked}
                  value={selectedPage.title}
                  onChange={(e) => updatePage(selectedPage.id, { title: e.target.value })}
                  placeholder="Tiêu đề trang..."
                  className="w-full text-2xl font-extrabold text-[#0f172a] dark:text-[#f8fafc] bg-transparent border-0 focus:outline-hidden focus:ring-0 placeholder-[#cbd5e1] leading-tight"
                />
              </div>

              <div className="flex items-center gap-1 py-2 border-y border-[#e2e8f0] dark:border-[#1e293b] mb-6">
                <button
                  onClick={() => setIsEditing(false)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                    !isEditing
                      ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                      : 'text-[#64748b] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white'
                  }`}
                >
                  Xem trước (Preview)
                </button>
                <button
                  disabled={selectedPage.isLocked}
                  onClick={() => setIsEditing(true)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                    isEditing
                      ? 'bg-[#e0e7ff] text-[#3730a3] dark:bg-[#1e293b] dark:text-[#818cf8]'
                      : 'text-[#64748b] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-white'
                  }`}
                >
                  Chỉnh sửa (Edit)
                </button>
              </div>

              <div className="flex-1">
                {isEditing && !selectedPage.isLocked ? (
                  <textarea
                    value={selectedPage.content}
                    onChange={(e) => updatePage(selectedPage.id, { content: e.target.value })}
                    placeholder="Bắt đầu gõ nội dung (Hỗ trợ định dạng Markdown: # Tiêu đề, **in đậm**, - danh sách...)..."
                    className="w-full h-96 p-4 rounded-xl border border-[#e2e8f0] bg-[#fbfcfd] dark:border-[#1e293b] dark:bg-[#131b2e] text-sm text-[#0f172a] dark:text-[#f8fafc] font-mono leading-relaxed focus:border-[#3f76ff] focus:outline-hidden transition-colors resize-y"
                  />
                ) : (
                  <div className="prose dark:prose-invert max-w-none text-sm text-[#334155] dark:text-[#cbd5e1] whitespace-pre-wrap leading-relaxed">
                    {selectedPage.content}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#94a3b8]">
              <span className="text-4xl mb-3">📄</span>
              <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc]">
                Chưa chọn tài liệu nào
              </h3>
              <p className="text-xs mt-1 mb-4">
                Chọn một trang ở thanh bên trái hoặc tạo trang tài liệu mới
              </p>
              <button
                onClick={handleAddNewPage}
                className="px-4 py-2 rounded-lg bg-[#3f76ff] hover:bg-[#2b64f3] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                + Tạo tài liệu mới
              </button>
            </div>
          )}
        </div>
      </div>

      <PlaneConfirmModal
        open={Boolean(confirmDeletePage)}
        title="Xóa tài liệu"
        description={
          confirmDeletePage
            ? `Bạn có chắc chắn muốn xóa tài liệu "${confirmDeletePage.title || 'Chưa đặt tên'}" không?`
            : ''
        }
        confirmText="Xóa tài liệu"
        tone="danger"
        onConfirm={() => {
          if (!confirmDeletePage) return;
          deletePage(confirmDeletePage.id);
          setSelectedPageId(null);
          setConfirmDeletePage(null);
        }}
        onClose={() => setConfirmDeletePage(null)}
      />
    </div>
  );
}

