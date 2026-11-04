import { useState } from 'react';
import { Outlet } from 'react-router';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { UrgentBanner } from './UrgentBanner';

// §11.1: header tetap di atas; sidebar kiri (drawer < 1024 px) + konten max-w-7xl.
export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="min-h-dvh">
      <Header onMenu={() => setMenuOpen(true)} menuOpen={menuOpen} />
      <div className="flex">
        <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
        <main className="min-w-0 flex-1 px-3.5 py-5 sm:px-6 sm:py-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <UrgentBanner />
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
