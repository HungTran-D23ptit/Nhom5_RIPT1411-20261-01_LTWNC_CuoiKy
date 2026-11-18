import { useProject } from '../context/ProjectContext';

export function PlaneShortcutsModal() {
  const { isShortcutsOpen, setIsShortcutsOpen } = useProject();

  if (!isShortcutsOpen) return null;

  const shortcutGroups = [
    {
      title: 'Điều hướng (Navigation)',
      items: [
        { keys: ['G', 'I'], label: 'Đi tới Thẻ công việc (Issues)' },
        { keys: ['G', 'C'], label: 'Đi tới Chu kỳ (Cycles)' },
        { keys: ['G', 'M'], label: 'Đi tới Phân hệ (Modules)' },
        { keys: ['G', 'V'], label: 'Đi tới Chế độ xem (Views)' },
        { keys: ['G', 'P'], label: 'Đi tới Tài liệu (Pages)' },
        { keys: ['G', 'A'], label: 'Đi tới Báo cáo (Analytics)' },
        { keys: ['G', 'S'], label: 'Đi tới Cài đặt dự án (Settings)' },
      ],
    },
    {
      title: 'Thao tác chung (Global Actions)',
      items: [
        { keys: ['C'], label: 'Tạo thẻ mới ở mọi màn hình' },
        { keys: ['⌘', 'K'], label: 'Mở thanh tìm kiếm & lệnh (Command Palette)' },
        { keys: ['?'], label: 'Mở / đóng bảng tra cứu phím tắt' },
        { keys: ['Esc'], label: 'Đóng modal, ngăn kéo chi tiết hoặc menu' },
      ],
    },
    {
      title: 'Chế độ xem & Thẻ (Detail & View)',
      items: [
        { keys: ['⌘', 'Enter'], label: 'Gửi bình luận hoặc xác nhận tạo thẻ' },
        { keys: ['Tab'], label: 'Chuyển focus nhanh qua các trường thuộc tính' },
        { keys: ['↑', '↓'], label: 'Di chuyển lựa chọn trong Command Palette' },
      ],
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fade-in select-none">
      <div
        className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#0c111d] border border-[#e2e8f0] dark:border-[#1e293b] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-14 px-6 border-b border-[#e2e8f0] dark:border-[#1e293b] flex items-center justify-between bg-[#fbfcfd] dark:bg-[#131b2e]">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#3f76ff]/10 text-[#3f76ff] flex items-center justify-center font-bold text-sm">
              ⌘
            </span>
            <div>
              <h3 className="text-sm font-bold text-[#0f172a] dark:text-[#f8fafc] leading-tight">
                Phím tắt thao tác nhanh (Keyboard Shortcuts)
              </h3>
              <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                Làm việc siêu tốc trên hệ thống Plane Groupwork
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsShortcutsOpen(false)}
            className="h-7 w-7 rounded-md flex items-center justify-center text-[#64748b] hover:text-[#0f172a] hover:bg-[#e2e8f0] dark:text-[#94a3b8] dark:hover:text-white dark:hover:bg-[#1e293b] transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {shortcutGroups.map((grp) => (
            <div key={grp.title}>
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#94a3b8] mb-3">
                {grp.title}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {grp.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2.5 rounded-lg border border-[#e2e8f0] dark:border-[#1e293b] bg-[#fbfcfd] dark:bg-[#131b2e]/60 hover:border-[#cbd5e1] dark:hover:border-[#334155] transition-colors"
                  >
                    <span className="text-xs text-[#334155] dark:text-[#cbd5e1] pr-2">
                      {item.label}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {item.keys.map((k, kIdx) => (
                        <kbd
                          key={kIdx}
                          className="min-w-5 h-5 px-1.5 rounded-md border border-[#cbd5e1] dark:border-[#334155] bg-white dark:bg-[#1e293b] text-[10px] font-bold font-mono text-[#0f172a] dark:text-[#f8fafc] flex items-center justify-center shadow-2xs"
                        >
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="h-12 px-6 border-t border-[#e2e8f0] dark:border-[#1e293b] flex items-center justify-between bg-[#fbfcfd] dark:bg-[#131b2e] text-[11px] text-[#64748b] dark:text-[#94a3b8]">
          <span>Gợi ý: Nhấn phím <kbd className="font-mono font-bold bg-[#e2e8f0] dark:bg-[#1e293b] px-1 py-0.5 rounded text-[10px]">?</kbd> bất kỳ lúc nào để mở hộp thoại này</span>
          <button
            onClick={() => setIsShortcutsOpen(false)}
            className="px-3 py-1 rounded-md bg-[#e2e8f0] dark:bg-[#1e293b] text-[#0f172a] dark:text-[#f8fafc] font-semibold hover:bg-[#cbd5e1] dark:hover:bg-[#334155] transition-colors cursor-pointer"
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
}

