  const sectionCopy = {
    overview: {
      title: "Welcome to Owner Dashboard",
      description: "Manage your water distribution business efficiently and effectively.",
    },
    totalReceived: {
      title: "Total Received Water Bottles",
      description: "Complete history of all stock received from factory.",
    },
    currentStock: {
      title: "Current Stock",
      description: "Current inventory of water bottles in stock.",
    },
    totalSold: {
      title: "Total Sold Water Bottles",
      description: "Complete history of all water bottles sold.",
    },
    report: {
      title: "Complete Report",
      description: "Comprehensive report of all operations.",
    },
    users: {
      title: "User Management",
      description: "Add, manage, and control user access to the system.",
    },
    setPrices: {
      title: "Set Prices",
      description: "Set and manage prices for different water bottle categories.",
    },
  };

  const copy = sectionCopy[activeSection] || sectionCopy.overview;
  const receivedRows = getFilteredReportData().totalReceived;
  const soldRows = getFilteredSoldData();

  const navItems = [
    { id: "totalReceived", title: "Total Received", subtitle: "አጠቃላይ የተረከብነው", icon: Package },
    { id: "currentStock", title: "Current Stock", subtitle: "አሁን ያለ ክምችት", icon: Milk },
    { id: "totalSold", title: "Total Sold", subtitle: "አጠቃላይ የተሸጠ", icon: BarChart3 },
    { id: "report", title: "Report", subtitle: "Complete Report", icon: FileText },
    { id: "users", title: "User Management", subtitle: "Manage Users", icon: Users },
    { id: "setPrices", title: "Set Prices", subtitle: "Manage Prices", icon: DollarSign },
  ];

  const refreshButton = (onClick, spinning, label) => (
    <button type="button" onClick={onClick} disabled={spinning} className={secondaryButtonClass}>
      <RefreshCw size={14} className={spinning ? "animate-spin" : ""} />
      <span>{spinning ? "Refreshing..." : label}</span>
    </button>
  );

  return (
    <div className={pageClass}>
      <PageHeader
        eyebrow="Owner"
        title={copy.title}
        description={copy.description}
        icon={BarChart3}
        actions={
          <>
            {activeSection !== "overview" && (
              <button
                type="button"
                className={secondaryButtonClass}
                onClick={(e) => handleMenuClick("overview", e)}
              >
                <ArrowLeft size={16} />
                Back to Overview
              </button>
            )}
            <button type="button" className={secondaryButtonClass} onClick={handleSettingsClick}>
              <Settings size={16} />
              Settings
            </button>
          </>
        }
      />

      {activeSection === "overview" && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={(e) => handleMenuClick(item.id, e)}
                  className="flex cursor-pointer items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
                >
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-600">
                    <Icon size={20} />
                  </span>
                  <span>
                    <span className="block text-base font-semibold text-slate-900">{item.title}</span>
                    <span className="block text-sm text-slate-500">{item.subtitle}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={Package} label="Total Received" value={totalReceived.toLocaleString()} hint="All time" />
            <StatCard icon={Milk} label="Current Stock" value={totalCurrentStock.toLocaleString()} hint="In stock" />
            <StatCard icon={BarChart3} label="Total Sold" value={totalSold.toLocaleString()} hint="All time" />
            <StatCard icon={DollarSign} label="Total Revenue" value={`${totalRevenue.toLocaleString()} ETB`} hint="Total earnings" />
          </div>
        </>
      )}

      {activeSection !== "overview" &&
        activeSection !== "users" &&
        activeSection !== "setPrices" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon={
                activeSection === "totalSold"
                  ? BarChart3
                  : activeSection === "report"
                  ? DollarSign
                  : Package
              }
              label={
                activeSection === "totalReceived"
                  ? "Total Received"
                  : activeSection === "currentStock"
                  ? "Current Stock"
                  : activeSection === "totalSold"
                  ? "Total Sold"
                  : "Total Revenue"
              }
              value={
                activeSection === "totalReceived"
                  ? totalReceived.toLocaleString()
                  : activeSection === "currentStock"
                  ? totalCurrentStock.toLocaleString()
                  : activeSection === "totalSold"
                  ? totalSold.toLocaleString()
                  : `${totalRevenue.toLocaleString()} ETB`
              }
              hint={
                activeSection === "currentStock"
                  ? "In stock"
                  : activeSection === "report"
                  ? "Total earnings"
                  : "All time"
              }
            />
          </div>
        )}

      {activeSection === "totalReceived" && (
        <SectionCard>
          <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Received Stock Records</h2>
              <p className="mt-0.5 text-sm text-slate-500">
                All water bottles received from the factory.
              </p>
            </div>
            {refreshButton(loadReceivedStock, loadingReceived, "Refresh")}
          </div>
          <DataTable>
            <thead>
              <tr className={tableHeadClass}>
                <th className={thClass}>Category (Liters)</th>
                <th className={thClass}>Quantity (Cases)</th>
                <th className={thClass}>Unit Price</th>
                <th className={thClass}>Delivery Date</th>
                <th className={thClass}>Store Keeper Name</th>
              </tr>
            </thead>
            <tbody>
              {loadingReceived ? (
                <EmptyRow colSpan={5}>Loading received stock from database...</EmptyRow>
              ) : receivedRows.length === 0 ? (
                <EmptyRow colSpan={5}>No factory delivery records found in the database.</EmptyRow>
              ) : (
                receivedRows.map((record, index) => (
                  <tr key={record.id || index} className={tableRowClass}>
                    <td className={`${tdClass} font-semibold text-slate-900`}>{record.category}</td>
                    <td className={tdClass}>{record.quantity.toLocaleString()}</td>
                    <td className={tdClass}>{record.unitPrice.toLocaleString()} ETB</td>
                    <td className={tdClass}>{record.date}</td>
                    <td className={tdClass}>{record.storeKeeperName}</td>
                  </tr>
                ))
              )}
            </tbody>
          </DataTable>
        </SectionCard>
      )}

      {activeSection === "currentStock" && (
        <SectionCard>
          <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Current Warehouse Stock Records</h2>
              <p className="mt-0.5 text-sm text-slate-500">
                Live inventory on hand per bottle category.
              </p>
            </div>
            {refreshButton(loadCurrentStock, loadingCurrentStock, "Refresh")}
          </div>
          <DataTable>
            <thead>
              <tr className={tableHeadClass}>
                <th className={thClass}>Category (Size)</th>
                <th className={thClass}>Quantity (Cases)</th>
                <th className={thClass}>Unit Price</th>
                <th className={thClass}>Total Value</th>
                <th className={thClass}>Status</th>
              </tr>
            </thead>
            <tbody>
              {loadingCurrentStock ? (
                <EmptyRow colSpan={5}>Loading current stock from database...</EmptyRow>
              ) : currentStockData.length === 0 ? (
                <EmptyRow colSpan={5}>No current inventory records found in database.</EmptyRow>
              ) : (
                currentStockData.map((record) => {
                  const isLowStock = record.quantity <= 15;
                  const isOut = record.quantity === 0;
                  return (
                    <tr key={record.productId} className={tableRowClass}>
                      <td className={`${tdClass} font-semibold text-slate-900`}>{record.category}</td>
                      <td className={tdClass}>{record.quantity.toLocaleString()} cases</td>
                      <td className={tdClass}>{record.unitPrice.toLocaleString()} ETB</td>
                      <td className={tdClass}>{record.price.toLocaleString()} ETB</td>
                      <td className={tdClass}>
                        {isOut ? (
                          <StatusBadge tone="danger">Out of Stock</StatusBadge>
                        ) : isLowStock ? (
                          <StatusBadge tone="warning">Low Stock</StatusBadge>
                        ) : (
                          <StatusBadge tone="success">In Stock</StatusBadge>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </DataTable>
        </SectionCard>
      )}

      {activeSection === "totalSold" && (
        <SectionCard>
          <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Sold Stock Records</h2>
              <p className="mt-0.5 text-sm text-slate-500">
                All water bottles sold by sales representatives.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {[
                ["all", "All"],
                ["weekly", "Weekly"],
                ["monthly", "Monthly"],
                ["yearly", "Yearly"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={soldFilter === value ? pillActiveClass : pillIdleClass}
                  onClick={() => setSoldFilter(value)}
                >
                  {label}
                </button>
              ))}
              {refreshButton(loadSoldStock, loadingSold, "Refresh")}
            </div>
          </div>
          <DataTable>
            <thead>
              <tr className={tableHeadClass}>
                <th className={thClass}>Category (Size)</th>
                <th className={thClass}>Quantity (Cases)</th>
                <th className={thClass}>Sales Representative</th>
                <th className={thClass}>Sale Date</th>
                <th className={thClass}>Total Revenue</th>
              </tr>
            </thead>
            <tbody>
              {loadingSold ? (
                <EmptyRow colSpan={5}>Loading sales transactions from database...</EmptyRow>
              ) : soldRows.length === 0 ? (
                <EmptyRow colSpan={5}>No sales transactions found in database for this period.</EmptyRow>
              ) : (
                soldRows.map((record, index) => (
                  <tr key={record.id || index} className={tableRowClass}>
                    <td className={`${tdClass} font-semibold text-slate-900`}>{record.category}</td>
                    <td className={tdClass}>{record.quantity.toLocaleString()} cases</td>
                    <td className={tdClass}>{record.salesPersonName}</td>
                    <td className={tdClass}>{record.date}</td>
                    <td className={`${tdClass} font-semibold text-slate-900`}>
                      {record.price.toLocaleString()} ETB
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </DataTable>
        </SectionCard>
      )}

      {activeSection === "report" && reportData && (
        <SectionCard padded>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Complete Operations and Financial Report</h2>
              <p className="mt-1 text-sm text-slate-500">
                Live audit of factory receipts, warehouse inventory, and sales.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {[
                ["all", "All Time"],
                ["monthly", "Monthly"],
                ["6months", "6 Months"],
                ["yearly", "Yearly"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={reportFilter === value ? pillActiveClass : pillIdleClass}
                  onClick={() => setReportFilter(value)}
                >
                  {label}
                </button>
              ))}
              {refreshButton(refreshAllReportData, refreshingReport, "Refresh")}
            </div>
          </div>
        </SectionCard>
      )}

      {activeSection === "users" && (
        <UserManagement onBack={(e) => handleMenuClick("overview", e)} />
      )}

      {activeSection === "setPrices" && (
        <PriceSetting onBack={(e) => handleMenuClick("overview", e)} initialTab="base" />
      )}

      {showSettings && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setShowSettings(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl"
            ref={settingsModalRef}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h2 className="text-lg font-semibold text-slate-900">Settings</h2>
              <button
                type="button"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                onClick={() => setShowSettings(false)}
              >
                <X size={20} />
              </button>
            </div>
            <div className="px-6 py-5">
              <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Lock size={18} className="text-blue-600" />
                Change Password
              </h3>
              <form onSubmit={handlePasswordChange} className="space-y-4">
                {[
                  ["currentPassword", "Current Password", showCurrentPassword, setShowCurrentPassword, "Enter current password"],
                  ["newPassword", "New Password", showNewPassword, setShowNewPassword, "Enter new password (min 8 characters)"],
                  ["confirmPassword", "Confirm New Password", showConfirmPassword, setShowConfirmPassword, "Confirm new password"],
                ].map(([name, label, visible, setVisible, placeholder]) => (
                  <div key={name}>
                    <label htmlFor={name} className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {label}
                    </label>
                    <div className="relative">
                      <input
                        type={visible ? "text" : "password"}
                        id={name}
                        name={name}
                        value={passwordForm[name]}
                        onChange={handleInputChange}
                        className={`${fieldClass} pr-11`}
                        placeholder={placeholder}
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                        onClick={() => setVisible(!visible)}
                      >
                        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>
                ))}
                {passwordError && <div className={alertErrorClass}>{passwordError}</div>}
                {passwordSuccess && <div className={alertSuccessClass}>{passwordSuccess}</div>}
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" className={secondaryButtonClass} onClick={() => setShowSettings(false)}>
                    Cancel
                  </button>
                  <button type="submit" className={primaryButtonClass}>
                    Change Password
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
