import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Edit3,
  MapPin,
  Package,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ROOM_TYPES, Room, RoomCondition, RoomType } from '../types/sarpras';
import { useSarpras } from '../services/sarprasStore';
import { formatCurrencyIDR } from '../utils/formatters';

interface RoomsViewProps {
  initialSearch?: string;
}

const ROOM_CONDITIONS: RoomCondition[] = ['Baik', 'Perlu Perbaikan', 'Renovasi'];

export const RoomsView: React.FC<RoomsViewProps> = ({ initialSearch = '' }) => {
  const { rooms, assets, saveRoom, deleteRoom } = useSarpras();

  const [search, setSearch] = useState(initialSearch);
  const [filterType, setFilterType] = useState<string>('Semua');
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Room | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Form fields
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [type, setType] = useState<RoomType>('Lab Pengujian');
  const [capacity, setCapacity] = useState(12);
  const [picName, setPicName] = useState('');
  const [picContact, setPicContact] = useState('');
  const [floor, setFloor] = useState('');
  const [condition, setCondition] = useState<RoomCondition>('Baik');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch]);

  const roomStatsMap = useMemo(() => {
    const map = new Map<
      string,
      { itemCount: number; unitCount: number; totalValue: number; items: typeof assets }
    >();
    rooms.forEach((r) => {
      map.set(r.id, { itemCount: 0, unitCount: 0, totalValue: 0, items: [] });
    });
    assets.forEach((a) => {
      const entry = map.get(a.roomId);
      if (entry) {
        entry.itemCount += 1;
        entry.unitCount += a.quantity;
        entry.totalValue += a.quantity * (a.unitPrice || 0);
        entry.items.push(a);
      }
    });
    return map;
  }, [assets, rooms]);

  const filteredRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rooms.filter((r) => {
      if (filterType !== 'Semua' && r.type !== filterType) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        r.picName.toLowerCase().includes(q) ||
        r.floor.toLowerCase().includes(q)
      );
    });
  }, [filterType, rooms, search]);

  const openAddModal = () => {
    setEditingRoom(null);
    const nextNum = String(rooms.length + 1).padStart(2, '0');
    setCode(`R-0${nextNum}`);
    setName('');
    setType('Lab Pengujian');
    setCapacity(12);
    setPicName('');
    setPicContact('');
    setFloor('Lantai 1');
    setCondition('Baik');
    setNotes('');
    setModalOpen(true);
  };

  const openEditModal = (room: Room) => {
    setEditingRoom(room);
    setCode(room.code);
    setName(room.name);
    setType(room.type);
    setCapacity(room.capacity);
    setPicName(room.picName);
    setPicContact(room.picContact);
    setFloor(room.floor);
    setCondition(room.condition);
    setNotes(room.notes);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim() || !picName.trim()) return;
    setBusy(true);
    try {
      await saveRoom(
        {
          code: code.trim(),
          name: name.trim(),
          type,
          capacity,
          picName: picName.trim(),
          picContact: picContact.trim(),
          floor: floor.trim(),
          condition,
          notes: notes.trim(),
        },
        editingRoom?.id
      );
      setModalOpen(false);
      if (selectedRoom && editingRoom?.id === selectedRoom.id) {
        setSelectedRoom({
          ...selectedRoom,
          code: code.trim(),
          name: name.trim(),
          type,
          capacity,
          picName: picName.trim(),
          picContact: picContact.trim(),
          floor: floor.trim(),
          condition,
          notes: notes.trim(),
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setDeleteError(null);
    try {
      const res = await deleteRoom(deleteTarget.id);
      if (!res.ok) {
        setDeleteError(res.message || 'Gagal menghapus ruangan.');
        return;
      }
      if (selectedRoom?.id === deleteTarget.id) setSelectedRoom(null);
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Katalog Ruangan &amp; Fasilitas
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {rooms.length} ruangan terdaftar · Total kapasitas{' '}
              {rooms.reduce((acc, r) => acc + r.capacity, 0)} orang
            </p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Ruangan
          </button>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto">
            {['Semua', ...ROOM_TYPES].map((rt) => (
              <button
                key={rt}
                type="button"
                onClick={() => setFilterType(rt)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  filterType === rt
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {rt}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari ruangan, kode, penanggung jawab..."
              className="w-full h-9 pl-9 pr-3 rounded-lg text-xs sm:text-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
            />
          </div>
        </div>
      </div>

      {/* Room Cards Grid */}
      {filteredRooms.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl py-14 px-6 text-center space-y-3">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Belum ada ruangan yang sesuai dengan filter.
          </p>
          <button
            type="button"
            onClick={openAddModal}
            className="px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 cursor-pointer"
          >
            Tambah Ruangan Baru
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredRooms.map((room) => {
            const stats = roomStatsMap.get(room.id) || {
              itemCount: 0,
              unitCount: 0,
              totalValue: 0,
              items: [],
            };
            return (
              <div
                key={room.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {room.code} · {room.type}
                      </div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                        {room.name}
                      </h3>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded border text-[11px] font-medium shrink-0 ${
                        room.condition === 'Baik'
                          ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900'
                          : room.condition === 'Perlu Perbaikan'
                            ? 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900'
                            : 'text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900'
                      }`}
                    >
                      {room.condition}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                    <div className="flex items-center gap-2">
                      <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">
                        PJ: <strong className="font-medium text-slate-800 dark:text-slate-200">{room.picName}</strong>
                        {room.picContact ? ` (${room.picContact})` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{room.floor || 'Lokasi gedung utama'}</span>
                    </div>
                    <div className="flex items-center gap-4 pt-1 font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        Kapasitas {room.capacity}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                        <Package className="w-3.5 h-3.5 text-slate-400" />
                        {stats.itemCount} jenis ({stats.unitCount} unit)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedRoom(room)}
                    className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    Lihat Daftar Aset ({stats.itemCount})
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(room)}
                      title="Edit ruangan"
                      className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(room);
                      }}
                      title="Hapus ruangan"
                      className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Room Detail & Assets Modal */}
      {selectedRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-3xl overflow-hidden my-auto">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Building2 className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {selectedRoom.name} ({selectedRoom.code})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {selectedRoom.type} · PJ: {selectedRoom.picName} · Kapasitas {selectedRoom.capacity} orang
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRoom(null)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {selectedRoom.notes && (
                <p className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                  {selectedRoom.notes}
                </p>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Daftar Aset di Ruangan Ini
                  </h4>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    Nilai total: {formatCurrencyIDR(roomStatsMap.get(selectedRoom.id)?.totalValue || 0)}
                  </span>
                </div>

                {(roomStatsMap.get(selectedRoom.id)?.items.length || 0) === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                    Belum ada aset yang ditempatkan di ruangan ini.
                  </div>
                ) : (
                  <div className="max-h-72 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                        <tr>
                          <th className="p-2.5">Kode</th>
                          <th className="p-2.5">Nama Aset</th>
                          <th className="p-2.5">Kategori</th>
                          <th className="p-2.5 text-right">Jumlah</th>
                          <th className="p-2.5">Kondisi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {roomStatsMap.get(selectedRoom.id)?.items.map((a) => (
                          <tr key={a.id}>
                            <td className="p-2.5 font-mono">{a.code}</td>
                            <td className="p-2.5 font-medium text-slate-900 dark:text-slate-100">
                              {a.name}
                            </td>
                            <td className="p-2.5 text-slate-600 dark:text-slate-300">{a.category}</td>
                            <td className="p-2.5 text-right font-mono tabular-nums">
                              {a.quantity} ({a.availableQty} siap)
                            </td>
                            <td className="p-2.5">
                              <span
                                className={
                                  a.condition === 'Baik'
                                    ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                                    : a.condition === 'Rusak Ringan'
                                      ? 'text-amber-600 dark:text-amber-400 font-medium'
                                      : 'text-red-600 dark:text-red-400 font-medium'
                                }
                              >
                                {a.condition}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    const r = selectedRoom;
                    setSelectedRoom(null);
                    openEditModal(r);
                  }}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Edit Info Ruangan
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRoom(null)}
                  className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Room Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-xl overflow-hidden my-auto">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingRoom ? 'Edit Data Ruangan' : 'Tambah Ruangan Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kode Ruang *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="R-LAB-03"
                    className="w-full h-9 px-3 rounded-lg text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nama Ruangan *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Lab Bahasa"
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Jenis Ruangan *
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as RoomType)}
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    {ROOM_TYPES.map((rt) => (
                      <option key={rt} value={rt}>
                        {rt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kapasitas (Orang) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    required
                    value={capacity}
                    onChange={(e) => setCapacity(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full h-9 px-3 rounded-lg text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Penanggung Jawab *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={picName}
                    onChange={(e) => setPicName(e.target.value)}
                    placeholder="Nama guru / staf"
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kontak PJ
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={picContact}
                    onChange={(e) => setPicContact(e.target.value)}
                    placeholder="0812-xxxx-xxxx"
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Lantai / Gedung
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={floor}
                    onChange={(e) => setFloor(e.target.value)}
                    placeholder="Lantai 2 - Gedung A"
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Kondisi Ruangan
                  </label>
                  <select
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as RoomCondition)}
                    className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  >
                    {ROOM_CONDITIONS.map((rc) => (
                      <option key={rc} value={rc}>
                        {rc}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Keterangan / Fasilitas
                  </label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full p-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 disabled:opacity-60 cursor-pointer"
                >
                  {busy ? 'Menyimpan...' : editingRoom ? 'Simpan Perubahan' : 'Simpan Ruangan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Room Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Hapus Ruangan
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Hapus ruangan <strong>{deleteTarget.name}</strong> ({deleteTarget.code})?
            </p>
            {deleteError && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                {deleteError}
              </div>
            )}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'Memproses...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
