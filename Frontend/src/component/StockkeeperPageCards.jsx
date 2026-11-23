import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Package,
  Truck,
  History,
  Database,
} from "lucide-react";

const StockkeeperPageCards = () => {
  const navigate = useNavigate();

  const cards = [
    {
      title: "Record Received",
      description: "Record new incoming stock and inventory.",
      icon: <Package className="text-emerald-600" size={28} />,
      path: "/StockKeeper/recordReceived"
    },
    {
      title: "Distribution",
      description: "Log the distribution and outflow of stock items.",
      icon: <Truck className="text-red-600" size={28} />,
      path: "/StockKeeper/distributionForm"
    },
    {
      title: "Stock Received History",
      description: "Review the history of all received stock.",
      icon: <History className="text-amber-600" size={28} />,
      path: "/StockKeeper/stockReceivedHistory"
    },
    {
      title: "Distribution History",
      description: "Review the history of all distributed stock.",
      icon: <History className="text-purple-600" size={28} />,
      path: "/StockKeeper/distributionHistory"
    },
    {
      title: "Current in Store",
      description: "See the current quantity of all items in stock.",
      icon: <Database className="text-blue-600" size={28} />,
      path: "/StockKeeper/currentStock"
    },
  ];

  const handleCardClick = (path) => {
    navigate(path);
  };

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {cards.map((card, index) => (
        <div
          key={index}
          className="transform cursor-pointer rounded-2xl border border-slate-200 bg-white p-6 shadow-lg transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:border-blue-500"
          onClick={() => handleCardClick(card.path)}
        >
          <div className="mb-4 flex items-start gap-4">
            <div className="rounded-xl border border-blue-100 bg-blue-50 p-3">
              {card.icon}
            </div>
            <h3 className="text-lg font-semibold leading-snug text-slate-900">
              {card.title}
            </h3>
          </div>
          <p className="mt-2 text-sm text-slate-600">{card.description}</p>
        </div>
      ))}
    </div>
  );
};

export default StockkeeperPageCards;
