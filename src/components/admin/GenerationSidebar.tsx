import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, PanelLeftClose, UserPlus, Users } from 'lucide-react';
import type { Member } from '../../types/genealogy';
import { buildAdminNewMember, buildAdminRoot } from '../../utils/adminQuickAdd';

type AddKind = 'con_trai' | 'con_gai' | 'vo';

interface Props {
  members: Member[];
  generateNextMemberId: (doi: number, vaiTro: Member['vai_tro'], husbandId?: string) => string;
  /** Mở form sửa trực tiếp với hồ sơ người mới đã điền sẵn. */
  onAddPerson: (draft: Member) => void;
  /** Bấm tên trong danh sách: căn cây tới người đó và mở chi tiết. */
  onSelectMember: (member: Member) => void;
  onClose: () => void;
}

const KIND_LABEL: Record<AddKind, string> = {
  con_trai: 'Con trai',
  con_gai: 'Con gái',
  vo: 'Vợ / con dâu',
};

const yearOf = (m: Member) => (m.nam_sinh ? ` (s. ${m.nam_sinh})` : '');

/**
 * Cột trái cho Admin: xem người theo từng đời và thêm người thẳng vào đời đó.
 * Chọn "là con của ai" (hoặc "vợ của ai") → form điền sẵn bố/mẹ/đời/thứ tự.
 */
export const GenerationSidebar: React.FC<Props> = ({
  members,
  generateNextMemberId,
  onAddPerson,
  onSelectMember,
  onClose,
}) => {
  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const maxDoi = useMemo(() => members.reduce((mx, m) => Math.max(mx, m.doi), 0), [members]);
  const [openDoi, setOpenDoi] = useState<Record<number, boolean>>({});
  const [addingDoi, setAddingDoi] = useState<number | null>(null);
  const [kind, setKind] = useState<AddKind>('con_trai');
  const [parentId, setParentId] = useState('');

  const doiList = Array.from({ length: maxDoi + 1 }, (_, i) => i + 1);

  const peopleOf = (doi: number) =>
    members
      .filter((m) => m.doi === doi)
      .sort((a, b) => {
        // Chồng/con trước, vợ ngay sau chồng.
        const ka = a.vai_tro === 'vo_dau' ? a.id_chong : a.id;
        const kb = b.vai_tro === 'vo_dau' ? b.id_chong : b.id;
        if (ka !== kb) {
          const pa = byId.get(ka);
          const pb = byId.get(kb);
          return (pa?.id_bo ?? '').localeCompare(pb?.id_bo ?? '') || (pa?.thu_tu ?? 0) - (pb?.thu_tu ?? 0) || ka.localeCompare(kb);
        }
        if (a.vai_tro === 'vo_dau' && b.vai_tro !== 'vo_dau') return 1;
        if (b.vai_tro === 'vo_dau' && a.vai_tro !== 'vo_dau') return -1;
        return a.thu_tu - b.thu_tu;
      });

  /** Người có thể làm bố/mẹ (đời trước) hoặc làm chồng (cùng đời). */
  const parentOptions = (doi: number, k: AddKind) =>
    k === 'vo'
      ? members.filter((m) => m.doi === doi && m.vai_tro === 'xuat_dinh')
      : members.filter((m) => m.doi === doi - 1 && m.vai_tro !== 'vo_dau');

  const optionLabel = (m: Member) => {
    const father = m.id_bo ? byId.get(m.id_bo) : undefined;
    return `${m.ho_ten}${yearOf(m)}${father ? ` — con ông ${father.ho_ten}` : ''}`;
  };

  const startAdd = (doi: number) => {
    // Đời 1 không có đời trước: chỉ thêm được vợ của Cụ Tổ.
    const k: AddKind = doi === 1 ? 'vo' : 'con_trai';
    setAddingDoi(doi);
    setKind(k);
    const opts = parentOptions(doi, k);
    setParentId(opts.length === 1 ? opts[0].id : '');
    setOpenDoi((prev) => ({ ...prev, [doi]: true }));
  };

  const changeKind = (doi: number, k: AddKind) => {
    setKind(k);
    const opts = parentOptions(doi, k);
    setParentId(opts.length === 1 ? opts[0].id : '');
  };

  const confirmAdd = () => {
    const parent = byId.get(parentId);
    if (!parent || addingDoi === null) return;
    const draft =
      kind === 'vo'
        ? buildAdminNewMember(parent, 'add_spouse', members, generateNextMemberId)
        : buildAdminNewMember(
            parent,
            'add_child',
            members,
            generateNextMemberId,
            kind === 'con_gai' ? 'con_gai' : 'xuat_dinh',
          );
    setAddingDoi(null);
    onAddPerson(draft);
  };

  const roleDot = (m: Member) =>
    m.vai_tro === 'xuat_dinh' ? 'bg-red-700' : m.vai_tro === 'con_gai' ? 'bg-sky-600' : 'bg-stone-800';

  return (
    <aside className="h-full w-full flex flex-col bg-[#fffaf0] border-r-2 border-amber-400/70 text-stone-900">
      <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2.5 bg-red-900 text-amber-50">
        <div className="font-extrabold flex items-center gap-1.5">
          <Users className="w-4 h-4" /> Thêm người theo đời
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Thu gọn cột"
          className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-white/15 cursor-pointer"
        >
          <PanelLeftClose className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2.5 space-y-2 text-sm">
        {members.length === 0 && (
          <div className="rounded-xl border-2 border-amber-400 bg-amber-50 p-3 space-y-2">
            <p className="font-semibold">Gia phả đang trống. Bắt đầu bằng Cụ Tổ (đời 1).</p>
            <button
              type="button"
              onClick={() => onAddPerson(buildAdminRoot(generateNextMemberId))}
              className="w-full min-h-[44px] rounded-xl bg-red-800 hover:bg-red-900 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" /> Thêm Cụ Tổ
            </button>
          </div>
        )}

        {members.length > 0 &&
          doiList.map((doi) => {
            const people = peopleOf(doi);
            const isNewDoi = doi > maxDoi;
            const open = openDoi[doi] ?? (doi <= 2 || isNewDoi);
            const adding = addingDoi === doi;
            const opts = adding ? parentOptions(doi, kind) : [];
            return (
              <section key={doi} className="rounded-xl border border-stone-200 bg-white shadow-sm">
                <button
                  type="button"
                  onClick={() => setOpenDoi((prev) => ({ ...prev, [doi]: !open }))}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 font-bold cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    Đời {doi}
                    {isNewDoi ? <span className="text-amber-700 font-semibold">(đời mới)</span> : null}
                  </span>
                  <span className="text-stone-500 font-semibold">{people.length} người</span>
                </button>

                {open && (
                  <div className="px-2.5 pb-2.5 space-y-1.5">
                    {people.length > 0 && (
                      <ul className="space-y-0.5">
                        {people.map((m) => (
                          <li key={m.id}>
                            <button
                              type="button"
                              onClick={() => onSelectMember(m)}
                              className={`w-full text-left px-2 py-1 rounded-lg hover:bg-amber-50 flex items-center gap-2 cursor-pointer ${
                                m.vai_tro === 'vo_dau' ? 'pl-6 text-stone-600' : 'font-semibold'
                              }`}
                            >
                              <span className={`w-2 h-2 rounded-full shrink-0 ${roleDot(m)}`} />
                              <span className="truncate">
                                {m.vai_tro === 'vo_dau' ? 'Vợ: ' : ''}
                                {m.ho_ten}
                                <span className="text-stone-400 font-normal">{yearOf(m)}</span>
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}

                    {!adding ? (
                      <button
                        type="button"
                        onClick={() => startAdd(doi)}
                        className="w-full min-h-[40px] rounded-lg border-2 border-dashed border-red-800/60 text-red-900 hover:bg-red-50 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <UserPlus className="w-4 h-4" /> Thêm người vào đời {doi}
                      </button>
                    ) : (
                      <div className="rounded-lg border-2 border-amber-400 bg-amber-50 p-2.5 space-y-2">
                        <div className="font-bold">Người mới ở đời {doi} là:</div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(Object.keys(KIND_LABEL) as AddKind[]).map((k) => {
                            const disabled = doi === 1 && k !== 'vo';
                            return (
                              <button
                                key={k}
                                type="button"
                                disabled={disabled}
                                onClick={() => changeKind(doi, k)}
                                className={`min-h-[38px] px-1.5 rounded-lg text-[13px] font-bold border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                                  kind === k
                                    ? 'bg-red-800 text-white border-red-800'
                                    : 'bg-white text-stone-800 border-stone-300 hover:bg-stone-50'
                                }`}
                              >
                                {KIND_LABEL[k]}
                              </button>
                            );
                          })}
                        </div>
                        <label className="block">
                          <span className="block font-bold mb-1">
                            {kind === 'vo' ? `Vợ của ông nào (đời ${doi})?` : `Con của ai (đời ${doi - 1})?`}
                          </span>
                          {opts.length === 0 ? (
                            <span className="block text-rose-800 font-semibold">
                              {kind === 'vo'
                                ? `Đời ${doi} chưa có con trai nào để thêm vợ.`
                                : `Đời ${doi - 1} chưa có ai — thêm người đời ${doi - 1} trước.`}
                            </span>
                          ) : (
                            <select
                              value={parentId}
                              onChange={(e) => setParentId(e.target.value)}
                              className="w-full px-2.5 py-2 text-[15px] border border-stone-300 rounded-lg bg-white"
                            >
                              <option value="">— Chọn người —</option>
                              {opts.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {optionLabel(m)}
                                </option>
                              ))}
                            </select>
                          )}
                        </label>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={!parentId}
                            onClick={confirmAdd}
                            className="flex-1 min-h-[40px] rounded-lg bg-red-800 hover:bg-red-900 disabled:opacity-40 text-white font-bold cursor-pointer"
                          >
                            Tiếp tục → điền tên
                          </button>
                          <button
                            type="button"
                            onClick={() => setAddingDoi(null)}
                            className="px-3 min-h-[40px] rounded-lg border border-stone-300 bg-white font-semibold cursor-pointer"
                          >
                            Hủy
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })}
      </div>
    </aside>
  );
};
