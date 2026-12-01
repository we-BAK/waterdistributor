import React from "react";
import { Outlet, useLocation } from "react-router-dom";
import Navbar from "../../component/header";
import logo from "../../assets/download.png";

const Layout = ({ user, onLogout }) => {
  const location = useLocation();
  const normalizedPath = location.pathname.toLowerCase().replace(/\/+$/, "");
  const isDashboardShell =
    normalizedPath === "/owner" ||
    normalizedPath === "/stockkeeper" ||
    normalizedPath === "/sales";

  if (isDashboardShell) {
    return (
      <div className="min-h-screen bg-slate-100 text-slate-900">
        <main className="mx-auto w-full max-w-[1440px] p-2 sm:p-4 lg:p-6">
          <Outlet context={{ user, onLogout }} />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-slate-50 to-cyan-50 text-slate-900">
      <Navbar
        appName="Water Distribution"
        logoSrc={logo}
        user={user}
        onLogout={onLogout}
      />
      <main className="mx-auto w-full max-w-7xl px-4 py-6 md:px-6 md:py-8">
        <Outlet context={{ user, onLogout }} />
      </main>
    </div>
  );
};

export default Layout;
