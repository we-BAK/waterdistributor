import React, { useState, useRef, useEffect } from 'react';
import { User, LogOut, Shield } from 'lucide-react';

const Navbar = ({ appName, logoSrc, onUserIconClick, user, onLogout }) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown when clicking outside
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
    <header className="relative w-full bg-white shadow-xs z-30 border-b border-gray-200">
      <div className="max-w-full mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Left Section: Logo & App Title */}
          <div className="flex items-center space-x-3 shrink-0">
            {logoSrc ? (
              <img className="h-8 w-auto rounded" src={logoSrc} alt={appName || "App Logo"} />
            ) : null}
            <div>
              <h1 className="text-lg font-bold text-gray-900 tracking-tight leading-none">
                {appName || "Water Distributor"}
              </h1>
              <p className="text-[11px] text-gray-400 font-medium">Distribution Management</p>
            </div>
          </div>

          {/* Center Section: Role indicator badge */}
          <div className="hidden sm:flex items-center gap-2">
            {user?.role && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                <Shield className="w-3.5 h-3.5" />
                <span>{user.role} Dashboard</span>
              </span>
            )}
          </div>

          {/* Right Section: User Profile & Dropdown */}
          <div className="shrink-0 relative" ref={dropdownRef}>
            <button
              onClick={handleUserClick}
              className="flex items-center gap-2.5 p-1.5 sm:px-3 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors text-left cursor-pointer"
              aria-label="User Profile Menu"
            >
              <div className="w-8 h-8 rounded-lg bg-blue-600 text-white font-bold flex items-center justify-center text-xs shadow-xs">
                {(user?.name || user?.role || "U").slice(0, 2).toUpperCase()}
              </div>
              {user && (
                <div className="hidden md:block text-xs">
                  <p className="font-semibold text-gray-900 leading-tight">{user.name || "User"}</p>
                  <p className="text-gray-400 text-[11px]">{user.role}</p>
                </div>
              )}
            </button>

            {dropdownOpen && (
              <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-lg border border-gray-200 py-1.5 z-50 text-sm">
                <div className="px-3.5 py-2 border-b border-gray-100">
                  <p className="font-semibold text-gray-900 text-xs truncate">
                    {user?.name || "System User"}
                  </p>
                  <p className="text-gray-400 text-[11px] font-mono truncate">
                    {user?.phone || user?.role}
                  </p>
                  {user?.role && (
                    <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700">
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
                    className="w-full text-left px-3.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors cursor-pointer"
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
