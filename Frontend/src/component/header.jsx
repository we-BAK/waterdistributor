import React, { useState, useRef, useEffect } from 'react';
import { User, LogOut, Shield } from 'lucide-react';

const Navbar = ({ appName, logoSrc, onUserIconClick, user, onLogout }) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleUserClick = () => {
    if (onUserIconClick) onUserIconClick();
    setDropdownOpen((prev) => !prev);
  };

  return (
    <header className="relative w-full bg-slate-900/80 backdrop-blur-md border-b border-slate-700 z-30">
      <div className="max-w-full mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-3 shrink-0">
            {logoSrc ? (
              <img className="h-8 w-auto rounded" src={logoSrc} alt={appName || "App Logo"} />
            ) : null}
            <div>
              <h1 className="text-lg font-bold text-white tracking-tight leading-none">
                {appName || "Water Distributor"}
              </h1>
              <p className="text-[11px] text-slate-400 font-medium">Distribution Management</p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2">
            {user?.role && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-400 border border-blue-500/30">
                <Shield className="w-3.5 h-3.5" />
                <span>{user.role} Dashboard</span>
              </span>
            )}
          </div>

          <div className="shrink-0 relative" ref={dropdownRef}>
            <button
              onClick={handleUserClick}
              className="flex items-center gap-2.5 p-1.5 sm:px-3 rounded-xl border border-slate-700 hover:bg-slate-800/50 transition-colors text-left cursor-pointer"
              aria-label="User Profile Menu"
            >
              <div className="w-8 h-8 rounded-lg bg-blue-600 text-white font-bold flex items-center justify-center text-xs shadow-xs">
                {(user?.name || user?.role || "U").slice(0, 2).toUpperCase()}
              </div>
              {user && (
                <div className="hidden md:block text-xs">
                  <p className="font-semibold text-white leading-tight">{user.name || "User"}</p>
                  <p className="text-slate-400 text-[11px]">{user.role}</p>
                </div>
              )}
            </button>

            {dropdownOpen && (
              <div className="absolute right-0 mt-2 w-52 bg-slate-900 rounded-xl shadow-2xl border border-slate-700 py-1.5 z-50 text-sm">
                <div className="px-3.5 py-2 border-b border-slate-800">
                  <p className="font-semibold text-white text-xs truncate">
                    {user?.name || "System User"}
                  </p>
                  <p className="text-slate-400 text-[11px] font-mono truncate">
                    {user?.phone || user?.role}
                  </p>
                  {user?.role && (
                    <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/20 text-blue-400">
                      {user.role}
                    </span>
                  )}
                </div>

                {onLogout && (
                  <button
                    onClick={() => {
                      setDropdownOpen(false);
                      onLogout();
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs font-medium text-red-400 hover:bg-red-500/10 flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out (መውጣት)</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
