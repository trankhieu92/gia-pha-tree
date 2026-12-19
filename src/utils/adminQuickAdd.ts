import type { Member } from '../types/genealogy';

// Quy tắc dữ liệu R5a: người đời 1–3 không ghi "còn sống".
const defaultStatus = (doi: number): Member['trang_thai'] => (doi <= 3 ? 'da_mat' : 'con_song');

function emptyMember(doi: number): Member {
  return {
    id: '',
    ho_ten: '',
    vai_tro: 'xuat_dinh',
    gioi_tinh: 'Nam',
    doi,
    id_bo: '',
    id_chong: '',
    thu_tu: 1,
    trang_thai: 'con_song',
    nam_sinh: '',
    ngay_mat: '',
    ngay_gio_am: '',
    thong_tin_chong: '',
    nghe_nghiep: '',
    noi_cong_tac: '',
    hoc_vi: '',
    hoc_ham: '',
    giai_thuong: '',
    so_dien_thoai: '',
    dia_chi: '',
    ghi_chu: '',
    chua_xac_minh: false,
    id_me: '',
    biet_danh: '',
    noi_an_tang: '',
    link_ban_do: '',
    hien_thi_in: true,
    xac_nhan: 'chua',
    xac_nhan_boi: '',
    xac_nhan_luc: null,
    version: 1,
  };
}

/** Thêm Cụ Tổ đời 1 khi gia phả còn trống. */
export function buildAdminRoot(
  generateNextMemberId: (doi: number, vaiTro: Member['vai_tro'], husbandId?: string) => string,
): Member {
  return {
    ...emptyMember(1),
    id: generateNextMemberId(1, 'xuat_dinh'),
    trang_thai: 'da_mat',
  };
}

export type QuickAddMode = 'add_child' | 'add_spouse';

/**
 * Admin thêm nhanh: dựng sẵn hồ sơ người mới (con hoặc vợ) với bố/mẹ/chồng,
 * đời và thứ tự đã điền, để form sửa chỉ còn hỏi tên và vài thông tin chính.
 */
export function buildAdminNewMember(
  parent: Member,
  mode: QuickAddMode,
  allMembers: Member[],
  generateNextMemberId: (doi: number, vaiTro: Member['vai_tro'], husbandId?: string) => string,
  childRole: 'xuat_dinh' | 'con_gai' = 'xuat_dinh',
): Member {
  const base = emptyMember(parent.doi);

  if (mode === 'add_spouse') {
    const wives = allMembers.filter((m) => m.vai_tro === 'vo_dau' && m.id_chong === parent.id);
    return {
      ...base,
      id: generateNextMemberId(parent.doi, 'vo_dau', parent.id),
      vai_tro: 'vo_dau',
      gioi_tinh: 'Nu',
      doi: parent.doi,
      id_chong: parent.id,
      thu_tu: wives.length > 0 ? Math.max(...wives.map((w) => w.thu_tu)) + 1 : 1,
      trang_thai: defaultStatus(parent.doi),
    };
  }

  // Thêm con: bố là người đang chọn (hoặc mẹ là con gái trong họ khi nối theo mẹ).
  const kids = allMembers.filter(
    (m) => m.id_bo === parent.id && (m.vai_tro !== 'vo_dau' || !m.id_chong),
  );
  const wives = allMembers
    .filter((m) => m.vai_tro === 'vo_dau' && m.id_chong === parent.id)
    .sort((a, b) => a.thu_tu - b.thu_tu);
  const newDoi = parent.doi + 1;
  return {
    ...base,
    id: generateNextMemberId(newDoi, 'xuat_dinh'),
    vai_tro: childRole,
    gioi_tinh: childRole === 'con_gai' ? 'Nu' : 'Nam',
    doi: newDoi,
    id_bo: parent.id,
    // Chỉ một vợ thì tự gán mẹ; nhiều vợ thì để Admin chọn trong form.
    id_me: parent.vai_tro === 'con_gai' ? parent.id : wives.length === 1 ? wives[0].id : '',
    thu_tu: kids.length > 0 ? Math.max(...kids.map((k) => k.thu_tu)) + 1 : 1,
    trang_thai: defaultStatus(newDoi),
  };
}
