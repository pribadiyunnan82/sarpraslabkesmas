import React, { useEffect, useState } from 'react';
import { NavSection } from './types/sarpras';
import { SarprasProvider } from './services/sarprasStore';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardView } from './components/DashboardView';
import { AssetsView } from './components/AssetsView';
import { RoomsView } from './components/RoomsView';
import { LoansView } from './components/LoansView';
import { MaintenanceView } from './components/MaintenanceView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';

const THEME_KEY = 'sarpras_os_theme_v1';

const SarprasWorkspace: React.FC = () => {
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [sectionSearch, setSectionSearch] = useState<string>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return false;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem(THEME_KEY, 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem(THEME_KEY, 'light');
    }
  }, [isDark]);

  const handleNavigate = (section: NavSection, searchQuery = '') => {
    setSectionSearch(searchQuery);
    setActiveSection(section);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={(sec) => handleNavigate(sec, '')}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeSection={activeSection}
          onSelectSection={handleNavigate}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          isDark={isDark}
          onToggleDark={() => setIsDark((prev) => !prev)}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {activeSection === 'dashboard' && (
            <DashboardView onNavigate={(sec) => handleNavigate(sec, '')} />
          )}
          {activeSection === 'assets' && <AssetsView initialSearch={sectionSearch} />}
          {activeSection === 'rooms' && <RoomsView initialSearch={sectionSearch} />}
          {activeSection === 'loans' && <LoansView initialSearch={sectionSearch} />}
          {activeSection === 'maintenance' && (
            <MaintenanceView initialSearch={sectionSearch} />
          )}
          {activeSection === 'reports' && (
            <ReportsView onNavigate={(sec) => handleNavigate(sec, '')} />
          )}
          {activeSection === 'settings' && <SettingsView />}
        </main>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <SarprasProvider>
        <SarprasWorkspace />
      </SarprasProvider>
    </ErrorBoundary>
  );
}
