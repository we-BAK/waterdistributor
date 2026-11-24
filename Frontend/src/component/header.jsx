import React, { useState, useRef, useEffect } from "react";
import { LogOut, Droplet, Shield } from "lucide-react";

const Navbar = ({ appName, logoSrc, onUserIconClick, user, onLogout }) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleUserClick = () => {
    if (onUserIconClick) onUserIconClick();
    setDropdownOpen((prev) => !prev);
  };

  return (
    <header className="sticky top-0 z-30 w-full border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="h-1 bg-gradient-to-r from-blue-600 to-indigo-600" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex h-16 items-center justify-between">
          <div className="flex min-w-0 items-center gap-3">
            {logoSrc ? (
              <img className="h-9 w-9 rounded-xl object-cover" src={logoSrc} alt={appName || "App Logo"} />
            ) : (
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-600">
                <Droplet className="h-5 w-5" />
              </span>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold tracking-tight text-slate-900">
                {appName || "Water Distributor"}
              </h1>
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Distribution Management
              </p>
            </div>
          </div>

          <div className="hidden items-center sm:flex">
            {user?.role ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                <Shield className="h-3.5 w-3.5" />
                <span>{user.role}</span>
              </span>
            ) : null}
          </div>

          <div className="relative shrink-0" ref={dropdownRef}>
            <button
              onClick={handleUserClick}
              className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 p-1.5 text-left transition hover:bg-slate-50 sm:px-3"
              aria-label="User Profile Menu"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-xs font-bold text-white">
                {(user?.name || user?.role || "U").slice(0, 2).toUpperCase()}
              </div>
              {user ? (
                <div className="hidden text-xs md:block">
                  <p className="font-semibold leading-tight text-slate-900">{user.name || "User"}</p>
                  <p className="text-[11px] text-slate-500">{user.role}</p>
                </div>
              ) : null}
            </button>

            {dropdownOpen ? (
              <div className="absolute right-0 z-50 mt-2 w-56 rounded-2xl border border-slate-200 bg-white py-1.5 text-sm shadow-lg">
                <div className="border-b border-slate-100 px-3.5 py-2">
                  <p className="truncate text-xs font-semibold text-slate-900">
                    {user?.name || "System User"}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">{user?.phone || user?.role}</p>
                  {user?.role ? (
                    <span className="mt-1 inline-block rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                      {user.role}
                    </span>
                  ) : null}
                </div>

                {onLogout ? (
                  <button
                    onClick={() => {
                      setDropdownOpen(false);
                      onLogout();
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 px-3.5 py-2 text-left text-xs font-medium text-red-600 transition hover:bg-red-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
