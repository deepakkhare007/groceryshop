import { NavLink, Route, Routes, Navigate } from "react-router-dom";
import BillPage from "./pages/BillPage";
import KhataPage from "./pages/KhataPage";
import StockPage from "./pages/StockPage";
import MorePage from "./pages/MorePage";
import { useSyncStatus } from "./sync/useSyncStatus";

const tabs = [
  { to: "/bill", label: "Bill" },
  { to: "/khata", label: "Khata" },
  { to: "/stock", label: "Stock" },
  { to: "/more", label: "More" },
];

export default function App() {
  const { pending, online } = useSyncStatus();

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <header
        style={{
          padding: "0.75rem 1rem",
          borderBottom: "1px solid #e2e8f0",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <strong>Kirana</strong>
        <span style={{ fontSize: 12, color: online ? "#16a34a" : "#b45309" }}>
          {online ? "Online" : "Offline"}
          {pending > 0 ? ` · ${pending} pending` : ""}
        </span>
      </header>

      <main style={{ flex: 1, overflow: "auto", padding: "1rem" }}>
        <Routes>
          <Route path="/" element={<Navigate to="/bill" replace />} />
          <Route path="/bill" element={<BillPage />} />
          <Route path="/khata" element={<KhataPage />} />
          <Route path="/stock" element={<StockPage />} />
          <Route path="/more" element={<MorePage />} />
        </Routes>
      </main>

      <nav
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          borderTop: "1px solid #e2e8f0",
        }}
      >
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            style={({ isActive }) => ({
              padding: "0.9rem 0",
              textAlign: "center",
              textDecoration: "none",
              fontWeight: isActive ? 600 : 400,
              color: isActive ? "#0f172a" : "#64748b",
            })}
          >
            {t.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
