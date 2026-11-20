import React from 'react';
import StockkeeperPageCards from '../../component/StockkeeperPageCards'; 

const StockKeeperDashboard = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 text-slate-100 space-y-6 p-4 sm:p-6 max-w-7xl mx-auto">
      <section className="rounded-2xl border border-slate-700 bg-slate-900/80 backdrop-blur-md p-6 shadow-lg">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
          Stock Keeper Dashboard
        </p>
        <div className="mt-3 space-y-2">
          <h1 className="text-2xl font-semibold text-white">Control inventory flows</h1>
          <p className="text-sm text-slate-400">
            Launch the action you need below to record received stock, distributions, and current balances in a single, consistent workspace.
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-700 bg-slate-900/80 backdrop-blur-md p-4 shadow-lg sm:p-6">
        <StockkeeperPageCards />
      </section>
    </div>
  );
};

export default StockKeeperDashboard;
 