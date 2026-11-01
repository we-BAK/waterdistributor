import React from 'react';
import { Outlet } from 'react-router-dom';   
import Navbar from '../../component/header';
import logo from '../../assets/download.png';

const Layout = ({ user, onLogout }) => {
  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <div className="flex-1 flex flex-col overflow-hidden">
        <Navbar 
          appName="Water Distribution"
          logoSrc={logo}
          user={user}
          onLogout={onLogout}
        />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <Outlet context={{ user, onLogout }} />
        </main>
      </div>
    </div>
  );
};

export default Layout;
