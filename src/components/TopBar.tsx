import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Building2,
  Menu,
  Moon,
  Package,
  Search,
  Sun,
  Wrench,
  X,
} from 'lucide-react';
import { NavSection } from '../types/sarpras';
import { useSarpras } from '../services/sarprasStore';

interface TopBarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection, searchQuery?: string) => void;
  onOpenMobileMenu: () => void;
  isDark: boolean;
  onToggleDark: () => void;
}

const SECTION_LABELS: Record<NavSection, string> = {
  dashboard: 'Ringkasan',
  assets: 'Inventaris Aset',
  rooms: 'Katalog Ruangan',
  loans: 'Sirkulasi Peminjaman',
  maintenance: 'Perawatan & Perbaikan',
  reports: 'Laporan Cetak',
  settings: 'Pengaturan Instansi',
};

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  onSelectSection,
  onOpenMobileMenu,
  isDark,
  onToggleDark,
}) => {
  const { assets, rooms, loans, maintenance, notifications } = useSarpras();
  const [searchText, setSearchText] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const notifContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
      if (
        notifContainerRef.current &&
        !notifContainerRef.current.contains(e.target as Node)
      ) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return [];

    const matchedAssets = assets
      .filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.code.toLowerCase().includes(q) ||
          a.roomName.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .map((a) => ({
        id: `a-${a.id}`,
        section: 'assets' as NavSection,
        title: a.name,
        subtitle: `${a.code} · ${a.roomName} · ${a.condition}`,
        query: a.code,
        kind: 'Aset',
      }));

    const matchedRooms = rooms
      .filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.code.toLowerCase().includes(q) ||
          r.picName.toLowerCase().includes(q)
      )
      .slice(0, 3)
      .map((r) => ({
        id: `r-${r.id}`,
        section: 'rooms' as NavSection,
        title: r.name,
        subtitle: `${r.code} · PJ: ${r.picName}`,
        query: r.code,
        kind: 'Ruangan',
      }));

    const matchedLoans = loans
      .filter(
        (l) =>
          l.borrowerName.toLowerCase().includes(q) ||
          l.assetName.toLowerCase().includes(q) ||
          l.loanCode.toLowerCase().includes(q)
      )
      .slice(0, 3)
      .map((l) => ({
        id: `l-${l.id}`,
        section: 'loans' as NavSection,
        title: `${l.borrowerName} — ${l.assetName}`,
        subtitle: `${l.loanCode} · ${l.status}`,
        query: l.loanCode,
        kind: 'Peminjaman',
      }));

    const matchedMaint = maintenance
      .filter(
        (m) =>
          m.assetName.toLowerCase().includes(q) ||
          m.ticketCode.toLowerCase().includes(q)
      )
      .slice(0, 2)
      .map((m) => ({
        id: `m-${m.id}`,
        section: 'maintenance' as NavSection,
        title: m.assetName,
        subtitle: `${m.ticketCode} · ${m.type} · ${m.status}`,
        query: m.ticketCode,
        kind: 'Perawatan',
      }));

    return [...matchedAssets, ...matchedRooms, ...matchedLoans, ...matchedMaint];
  }, [assets, loans, maintenance, rooms, searchText]);

  return (
    <header className="no-print sticky top-0 z-30 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-4">
      {/* Left: Mobile Trigger + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
          className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline text-slate-400 dark:text-slate-500 whitespace-nowrap">
            Sarpras OS
          </span>
          <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
            /
          </span>
          <h1 className="font-semibold text-slate-900 dark:text-slate-100 truncate">
            {SECTION_LABELS[activeSection]}
          </h1>
        </div>
      </div>

      {/* Center/Right: Quick Search + Notifications + Theme Toggle */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div ref={searchContainerRef} className="relative w-44 sm:w-72 md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchText}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => {
              setSearchText(e.target.value);
              setSearchOpen(true);
            }}
            placeholder="Cari aset, ruang, peminjam... (Ctrl+K)"
            className="w-full h-9 pl-9 pr-8 rounded-lg text-xs sm:text-sm bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
          />
          {searchText && (
            <button
              type="button"
              onClick={() => setSearchText('')}
              aria-label="Bersihkan pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {searchOpen && searchText.trim().length > 0 && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg overflow-hidden z-50">
              {searchResults.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  Tidak ada hasil untuk &ldquo;{searchText}&rdquo;
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
                  {searchResults.map((res) => (
                    <button
                      key={res.id}
                      type="button"
                      onClick={() => {
                        onSelectSection(res.section, res.query);
                        setSearchOpen(false);
                        setSearchText('');
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors flex items-start justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {res.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {res.subtitle}
                        </div>
                      </div>
                      <span className="text-[11px] font-medium text-teal-700 dark:text-teal-400 shrink-0 pt-0.5">
                        {res.kind}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Notifications Popover */}
        <div ref={notifContainerRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notifikasi sistem"
            className="relative h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {notifications.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded bg-red-600 text-white text-[10px] font-mono font-semibold flex items-center justify-center tabular-nums">
                {notifications.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Peringatan &amp; Pengingat
                </span>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {notifications.length} item
                </span>
              </div>
              {notifications.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Semua aset, peminjaman, dan perawatan dalam status aman.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        onSelectSection(n.targetSection);
                        setNotifOpen(false);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors flex items-start gap-3 cursor-pointer"
                    >
                      <div className="mt-0.5 shrink-0">
                        {n.severity === 'danger' ? (
                          <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
                        ) : n.severity === 'warning' ? (
                          <Wrench className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                        ) : n.targetSection === 'rooms' ? (
                          <Building2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                        ) : (
                          <Package className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {n.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                          {n.description}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Light / Dark Mode Toggle */}
        <button
          type="button"
          onClick={onToggleDark}
          aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          title={isDark ? 'Mode Terang' : 'Mode Gelap'}
          className="h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
};
