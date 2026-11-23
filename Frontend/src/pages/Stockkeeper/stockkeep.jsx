import React from 'react';
import StockkeeperPageCards from '../../component/StockkeeperPageCards'; 

const StockKeeperDashboard = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-100 to-blue-100 text-slate-900 space-y-6 p-4 sm:p-6 max-w-7xl mx-auto">
      <section className="rounded-2xl border border-slate-200 bg-white/80 p-6 shadow-lg">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-600">
          Stock Keeper Dashboard
        </p>
        <div className="mt-3 space-y-2">
          <h1 className="text-2xl font-semibold text-slate-900">Control inventory flows</h1>
          <p className="text-sm text-slate-600">
            Launch the action you need below to record received stock, distributions, and current balances in a single, consistent workspace.
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white/80 p-4 shadow-lg sm:p-6">
        <StockkeeperPageCards />
      </section>
    </div>
  );
};

export default StockKeeperDashboard;
 

