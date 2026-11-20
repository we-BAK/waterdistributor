import React, { useMemo, useState } from "react";
import { Package, FileText, BarChart3, Truck } from "lucide-react";

import AssignedStock from "./AssignedStock";
import InsertSale from "./InsertSale";
import SellingHistory from "./SellingHistory";
import DistributionHistory from "../../component/DistributionHistory";

const sectionConfig = [
  {
    id: "received",
    label: "የተቀበሉ ቦታሎች",
    description: "ከመደብሩ የተቀበሉትን የውሃ ቦታሎች ይቆጣጠሩ።",
    icon: Package,
    component: AssignedStock,
  },
  {
    id: "insert",
    label: "የሽያጭ መዝገብ",
    description: "አዲስ የሽያጭ ዝውውሮችን በፍጥነት ይመዝግቡ።",
    icon: FileText,
    component: InsertSale,
  },
  {
    id: "history",
    label: "የሽያጭ ታሪክ",
    description: "ሙሉ የሽያጭ ታሪክዎን ይመልከቱ እና ይዘምኑ።",
    icon: BarChart3,
    component: SellingHistory,
  },
  {
    id: "distributionHistory",
    label: "የተላለፈ ታሪክ (Distribution History)",
    description: "ከመጋዘን ለእርስዎ የተሰጡ የውሃ እቃዎች ሙሉ ታሪክ።",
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
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 text-slate-100 space-y-6 p-4 sm:p-6 max-w-7xl mx-auto">
      <section class="rounded-2xl border border-slate-700 bg-slate-900/80 backdrop-blur-md p-6 shadow-lg">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
          Sales Dashboard
        </p>
        <div className="mt-3 space-y-2">
          <h1 className="text-2xl font-semibold text-white">
            Manage daily activities
          </h1>
          <p className="text-sm text-slate-400">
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
                    ? "border-blue-500 bg-blue-600 text-white shadow-lg"
                    : "border-slate-700 bg-slate-950/50 text-slate-400 hover:border-blue-500 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon size={18} />
                {label}
              </button>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-700 bg-slate-900/80 backdrop-blur-md p-4 shadow-lg sm:p-6">
        <div className="mb-4 border-b border-slate-800 pb-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
            Current module
          </p>
          <h2 className="mt-2 text-xl font-semibold text-white">
            {activeMeta.label}
          </h2>
          <p className="text-sm text-slate-400">{activeMeta.description}</p>
        </div>
        <div
          key={activeSection}
          className="rounded-xl bg-slate-950/50 p-2 sm:p-4 border border-slate-800"
        >
          <ActiveSectionComponent />
        </div>
      </section>
    </div>
  );
}

export default Salesperson;
