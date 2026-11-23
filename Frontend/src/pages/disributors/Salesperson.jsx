import React, { useMemo, useState } from "react";
import { Package, FileText, BarChart3, Truck } from "lucide-react";

import AssignedStock from "./AssignedStock";
import InsertSale from "./InsertSale";
import SellingHistory from "./SellingHistory";
import DistributionHistory from "../../component/DistributionHistory";

const sectionConfig = [
  {
    id: "received",
    label: "Received Bottles",
    description: "Receive delivered bottles from the warehouse.",
    icon: Package,
    component: AssignedStock,
  },
  {
    id: "insert",
    label: "Record Sale",
    description: "Record new sale transactions.",
    icon: FileText,
    component: InsertSale,
  },
  {
    id: "history",
    label: "Sales History",
    description: "View full sales history.",
    icon: BarChart3,
    component: SellingHistory,
  },
  {
    id: "distributionHistory",
    label: "Distribution History",
    description: "View distribution history to sales.",
    icon: Truck,
    component: DistributionHistory,
  },
];

function Salesperson() {
  const [activeSection, setActiveSection] = useState('history');

  const activeMeta = useMemo(
    () => sectionConfig.find((section) => section.id === activeSection) ?? sectionConfig[0],
    [activeSection]
  );

  const ActiveSectionComponent = activeMeta.component;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-100 to-blue-100 text-slate-900 space-y-6 p-4 sm:p-6 max-w-7xl mx-auto">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-lg">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
          Sales Dashboard
        </p>
        <div className="mt-3 space-y-2">
          <h1 className="text-2xl font-semibold text-slate-900">
            Manage daily activities
          </h1>
          <p className="text-sm text-slate-600">
            Select one of the workspaces below to keep every sales flow aligned with
            the rest of the system.
          </p>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          {sectionConfig.map(({ id, label, icon }) => {
            const Icon = icon;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveSection(id)}
                aria-pressed={activeSection === id}
                className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-all ${
                  activeSection === id
                    ? "border-blue-500 bg-blue-100 text-blue-700 shadow-sm"
                    : "border-slate-200 bg-white text-slate-600 hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700"
                }`}
              >
                <Icon size={18} />
                {label}
              </button>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-lg sm:p-6">
        <div className="mb-4 border-b border-slate-200 pb-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
            Current module
          </p>
          <h2 className="mt-2 text-xl font-semibold text-slate-900">
            {activeMeta.label}
          </h2>
          <p className="text-sm text-slate-600">{activeMeta.description}</p>
        </div>
        <div
          key={activeSection}
          className="rounded-xl bg-slate-50 p-2 sm:p-4 border border-slate-200"
        >
          <ActiveSectionComponent />
        </div>
      </section>
    </div>
  );
}

export default Salesperson;
