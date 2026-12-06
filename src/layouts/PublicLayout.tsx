import { useQuery } from '@tanstack/react-query';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { DemoBanner } from '../components/DemoBanner';
import { useTheme } from '../hooks/useTheme';
import { api } from '../services/api';

export function PublicLayout() {
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const { data: config } = useQuery({
    queryKey: ['public-config'],
    queryFn: api.getPublicConfig,
    staleTime: 30_000,
  });

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/countries', label: 'Countries' },
    { to: '/numbers', label: 'Numbers' },
    { to: '/about', label: 'About' },
    { to: '/admin', label: 'Admin' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-[#0B1220] dark:text-white transition-colors duration-200">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-[#26364D] bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2878E8]"
          >
            SMS HUB
          </Link>

          {/* Zone 2: 5 concise single-line navigation links */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `text-sm font-medium whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
                    isActive
                      ? 'text-[#2878E8] border-[#2878E8]'
                      : 'text-slate-600 dark:text-[#A8B5C7] border-transparent hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-[#26364D]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: 1 primary action on desktop, menu toggle on mobile */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/numbers"
              className="hidden md:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold rounded-lg bg-[#2878E8] text-white hover:bg-[#1E63C6] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2878E8]"
            >
              Browse Numbers
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
              className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-slate-200 dark:border-[#26364D] text-slate-700 dark:text-[#A8B5C7] hover:text-slate-900 dark:hover:text-white"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-[#26364D] bg-white dark:bg-[#111C2E] px-4 py-4 space-y-2">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `block px-3 py-2.5 rounded-lg text-sm font-medium ${
                    isActive
                      ? 'bg-[#2878E8]/15 text-[#2878E8]'
                      : 'text-slate-700 dark:text-[#A8B5C7] hover:bg-slate-100 dark:hover:bg-[#172438]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-2 border-t border-slate-200 dark:border-[#26364D] flex items-center justify-between">
              <Link
                to="/numbers"
                onClick={() => setMobileMenuOpen(false)}
                className="px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#2878E8] text-white"
              >
                Browse Numbers
              </Link>
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-2 px-3 py-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#26364D] text-slate-700 dark:text-[#A8B5C7]"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Maintenance or Demo Mode Notice */}
      {config?.maintenanceMode && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 text-amber-900 dark:text-[#D5B45C] text-sm px-4 py-2.5 text-center">
          SMS HUB is currently undergoing scheduled maintenance. Some live updates may be paused.
        </div>
      )}

      {config?.demoMode && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <DemoBanner visible={true} compact />
        </div>
      )}

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 dark:border-[#26364D] bg-white dark:bg-[#111C2E] mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-8 border-b border-slate-200 dark:border-[#26364D]">
            <div className="md:col-span-2 space-y-3">
              <p className="font-display text-base font-bold text-slate-900 dark:text-white">SMS HUB</p>
              <p className="text-sm text-slate-600 dark:text-[#A8B5C7] max-w-md leading-relaxed">
                Public SMS inbox directory aggregating authorized public test numbers. Never use public inboxes for
                banking, private accounts, or confidential verification codes.
              </p>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">Platform</p>
              <ul className="space-y-2 text-sm text-slate-600 dark:text-[#A8B5C7]">
                <li>
                  <Link to="/countries" className="hover:text-[#2878E8] transition-colors">
                    Countries
                  </Link>
                </li>
                <li>
                  <Link to="/numbers" className="hover:text-[#2878E8] transition-colors">
                    Public Numbers
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="hover:text-[#2878E8] transition-colors">
                    About
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">Legal &amp; Governance</p>
              <ul className="space-y-2 text-sm text-slate-600 dark:text-[#A8B5C7]">
                <li>
                  <Link to="/privacy" className="hover:text-[#2878E8] transition-colors">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="hover:text-[#2878E8] transition-colors">
                    Terms of Service
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-[#2878E8] transition-colors">
                    Contact &amp; Removals
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-[#A8B5C7]">
            <p>© {new Date().getFullYear()} SMS HUB. Publicly accessible SMS inbox aggregator.</p>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#26364D] text-slate-700 dark:text-[#A8B5C7] hover:text-slate-900 dark:hover:text-white hover:border-slate-300 dark:hover:border-[#2878E8] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
