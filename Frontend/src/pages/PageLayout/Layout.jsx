import React from "react";
import { Outlet } from "react-router-dom";
import Navbar from "../../component/header";
import logo from "../../assets/download.png";

const Layout = ({ user, onLogout }) => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-sky-100 text-slate-900">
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
