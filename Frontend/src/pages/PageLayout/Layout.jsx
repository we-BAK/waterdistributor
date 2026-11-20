import React from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from '../../component/header';
import logo from '../../assets/download.png';

const Layout = ({ user, onLogout }) => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 text-slate-100 overflow-x-hidden">
      <Navbar
        appName="Water Distribution"
        logoSrc={logo}
        user={user}
        onLogout={onLogout}
      />
      <main className="flex-1 overflow-y-auto p-4 md:p-6 max-w-7xl mx-auto">
        <Outlet context={{ user, onLogout }} />
      </main>
    </div>
  );
};

export default Layout;
