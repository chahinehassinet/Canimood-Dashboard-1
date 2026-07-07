import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line
} from "recharts";
import {
  Droplet, LayoutDashboard, ShoppingCart, Package, Megaphone, Receipt,
  FileBarChart, Settings, Plus, Trash2, Download, AlertCircle, ChevronRight
} from "lucide-react";

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const MONTH_NAMES = ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];

const fmtEUR = (n) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n || 0);
const fmtEUR2 = (n) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 2 }).format(n || 0);
const fmtPct = (n) => `${(n || 0).toFixed(1)} %`;

function monthLabel(m) {
  if (!m) return "";
  const [y, mo] = m.split("-").map(Number);
  return `${MONTH_NAMES[mo - 1]} ${y}`;
}
function quarterOf(m) {
  const mo = Number(m.split("-")[1]);
  return Math.ceil(mo / 3);
}
function yearOf(m) {
  return Number(m.split("-")[0]);
}
function thisMonthStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

const DEFAULT_CONFIG = {
  asins: [
    { id: "asin1", name: "Fontaine ABS", sku: "" },
    { id: "asin2", name: "Fontaine Inox", sku: "" },
    { id: "asin3", name: "Filtre fontaine", sku: "" },
    { id: "asin4", name: "Pompe à eau", sku: "" },
  ],
  countries: [
    { code: "FR", name: "France" },
    { code: "BE", name: "Belgique" },
    { code: "IT", name: "Italie" },
    { code: "ES", name: "Espagne" },
  ],
  urssafRate: 12.3,
  cfpRate: 0.1,
  tvaEnabled: false,
  abattementIR: 71,
};

const STORAGE_KEYS = {
  config: "fba-config",
  sales: "fba-sales",
  ads: "fba-ads",
  appro: "fba-appro",
  charges: "fba-charges",
};

// Stockage local au navigateur (persiste entre les sessions sur le même
// ordinateur/navigateur, mais n'est pas partagé entre appareils).
async function loadKey(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) return JSON.parse(raw);
    return fallback;
  } catch (e) {
    return fallback;
  }
}
async function saveKey(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error("storage error", key, e);
  }
}

const NAV = [
  { id: "dashboard", label: "Vue d'ensemble", icon: LayoutDashboard },
  { id: "sales", label: "Ventes", icon: ShoppingCart },
  { id: "appro", label: "Achats & stock", icon: Package },
  { id: "ads", label: "Publicité", icon: Megaphone },
  { id: "charges", label: "Charges & cotisations", icon: Receipt },
  { id: "bilan", label: "Bilan annuel", icon: FileBarChart },
  { id: "settings", label: "Paramètres", icon: Settings },
];

export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState("dashboard");
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [sales, setSales] = useState([]);
  const [ads, setAds] = useState([]);
  const [appro, setAppro] = useState([]);
  const [charges, setCharges] = useState([]);

  const [filters, setFilters] = useState({
    year: new Date().getFullYear(),
    quarter: "all",
    country: "all",
  });

  useEffect(() => {
    (async () => {
      const [c, s, a, ap, ch] = await Promise.all([
        loadKey(STORAGE_KEYS.config, DEFAULT_CONFIG),
        loadKey(STORAGE_KEYS.sales, []),
        loadKey(STORAGE_KEYS.ads, []),
        loadKey(STORAGE_KEYS.appro, []),
        loadKey(STORAGE_KEYS.charges, []),
      ]);
      setConfig(c);
      setSales(s);
      setAds(a);
      setAppro(ap);
      setCharges(ch);
      setLoaded(true);
    })();
  }, []);

  const persist = useCallback((key, setter, value) => {
    setter(value);
    saveKey(key, value);
  }, []);

  const exportAllData = useCallback(() => {
    const payload = { config, sales, ads, appro, charges, exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `canimood-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [config, sales, ads, appro, charges]);

  const importAllData = useCallback((file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const payload = JSON.parse(e.target.result);
        if (payload.config) persist(STORAGE_KEYS.config, setConfig, payload.config);
        if (payload.sales) persist(STORAGE_KEYS.sales, setSales, payload.sales);
        if (payload.ads) persist(STORAGE_KEYS.ads, setAds, payload.ads);
        if (payload.appro) persist(STORAGE_KEYS.appro, setAppro, payload.appro);
        if (payload.charges) persist(STORAGE_KEYS.charges, setCharges, payload.charges);
        alert("Sauvegarde restaurée avec succès.");
      } catch (err) {
        alert("Fichier invalide : impossible de lire cette sauvegarde.");
      }
    };
    reader.readAsText(file);
  }, [persist]);

  const availableYears = useMemo(() => {
    const ys = new Set([new Date().getFullYear()]);
    sales.forEach((s) => ys.add(yearOf(s.month)));
    ads.forEach((s) => ys.add(yearOf(s.month)));
    appro.forEach((s) => ys.add(yearOf(s.date.slice(0, 7))));
    charges.forEach((s) => ys.add(yearOf(s.month)));
    return Array.from(ys).sort((a, b) => b - a);
  }, [sales, ads, appro, charges]);

  if (!loaded) {
    return (
      <div style={{ padding: "3rem", textAlign: "center", color: "var(--text-secondary, #667)" }}>
        Chargement du tableau de bord…
      </div>
    );
  }

  return (
    <div className="fba-app">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap');
        .fba-app {
          --ink: #12232b;
          --ink-soft: #4d6470;
          --ink-mute: #8aa0a9;
          --paper: #f4f8f7;
          --card: #ffffff;
          --line: #dbe6e4;
          --teal: #0e7c86;
          --teal-dark: #075158;
          --teal-light: #e3f3f2;
          --amber: #d98b2b;
          --amber-light: #fbf0de;
          --red: #c1453b;
          --red-light: #fbe9e7;
          --green: #2f8f5b;
          --green-light: #e6f4ec;
          font-family: 'Inter', -apple-system, sans-serif;
          color: var(--ink);
          background: var(--paper);
          border-radius: 16px;
          overflow: hidden;
          border: 1px solid var(--line);
          display: grid;
          grid-template-columns: 232px 1fr;
          min-height: 640px;
        }
        .fba-app h1, .fba-app h2, .fba-app h3 { font-family: 'Space Grotesk', sans-serif; margin: 0; }
        .fba-app .mono { font-family: 'IBM Plex Mono', monospace; font-variant-numeric: tabular-nums; }
        .fba-sidebar {
          background: var(--teal-dark);
          color: #eaf5f4;
          padding: 20px 14px;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .fba-logo {
          display: flex;
          align-items: center;
          gap: 8px;
          color: #fff;
          padding: 4px 8px 20px 8px;
        }
        .fba-navbtn {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 12px;
          border-radius: 10px;
          font-size: 13.5px;
          font-weight: 500;
          color: #cfe6e4;
          cursor: pointer;
          border: none;
          background: transparent;
          text-align: left;
          width: 100%;
        }
        .fba-navbtn:hover { background: rgba(255,255,255,0.08); color: #fff; }
        .fba-navbtn.active { background: #ffffff; color: var(--teal-dark); }
        .fba-main { padding: 24px 28px; overflow-y: auto; max-height: 900px; }
        .fba-card {
          background: var(--card);
          border: 1px solid var(--line);
          border-radius: 12px;
          padding: 16px 18px;
        }
        .fba-kpi-label { font-size: 12px; color: var(--ink-soft); font-weight: 500; margin-bottom: 6px; }
        .fba-kpi-value { font-size: 24px; font-weight: 600; font-family: 'Space Grotesk', sans-serif; }
        .fba-input, .fba-select {
          border: 1px solid var(--line);
          border-radius: 8px;
          padding: 7px 10px;
          font-size: 13px;
          font-family: 'Inter', sans-serif;
          background: #fff;
          color: var(--ink);
        }
        .fba-input:focus, .fba-select:focus { outline: 2px solid var(--teal); outline-offset: 1px; }
        .fba-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: var(--teal);
          color: #fff;
          border: none;
          border-radius: 8px;
          padding: 8px 14px;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
        }
        .fba-btn:hover { background: var(--teal-dark); }
        .fba-btn.ghost {
          background: transparent;
          color: var(--ink-soft);
          border: 1px solid var(--line);
        }
        .fba-btn.ghost:hover { background: #eef4f3; }
        .fba-table { width: 100%; border-collapse: collapse; font-size: 13px; }
        .fba-table th {
          text-align: left;
          font-weight: 500;
          color: var(--ink-soft);
          font-size: 11.5px;
          text-transform: uppercase;
          letter-spacing: 0.02em;
          padding: 8px 10px;
          border-bottom: 1px solid var(--line);
        }
        .fba-table td { padding: 8px 10px; border-bottom: 1px solid #eef2f1; }
        .fba-table tr:hover td { background: #f9fbfa; }
        .fba-badge {
          display: inline-block;
          font-size: 11px;
          font-weight: 600;
          padding: 2px 8px;
          border-radius: 20px;
        }
        .fba-icon-btn {
          background: transparent;
          border: none;
          cursor: pointer;
          color: var(--ink-mute);
          padding: 4px;
          border-radius: 6px;
        }
        .fba-icon-btn:hover { color: var(--red); background: var(--red-light); }
        .fba-section-title {
          font-size: 18px;
          font-weight: 600;
          margin-bottom: 4px;
        }
        .fba-subtitle { color: var(--ink-soft); font-size: 13px; margin-bottom: 18px; }
        .fba-filterbar {
          display: flex;
          gap: 10px;
          align-items: center;
          margin-bottom: 20px;
          flex-wrap: wrap;
        }
        .fba-note {
          font-size: 12px;
          color: var(--ink-soft);
          background: var(--amber-light);
          border: 1px solid #f0dcb8;
          padding: 8px 12px;
          border-radius: 8px;
          display: flex;
          gap: 8px;
          align-items: flex-start;
        }
      `}</style>

      <div className="fba-sidebar">
        <div className="fba-logo">
          <Droplet size={22} strokeWidth={2.2} />
          <h1 style={{ fontSize: 17, fontWeight: 700 }}>CANIMOOD</h1>
        </div>
        {NAV.map((n) => {
          const Icon = n.icon;
          return (
            <button
              key={n.id}
              className={"fba-navbtn" + (tab === n.id ? " active" : "")}
              onClick={() => setTab(n.id)}
            >
              <Icon size={16} />
              {n.label}
            </button>
          );
        })}
        <div style={{ marginTop: "auto", fontSize: 11, color: "#8fb9b6", padding: "10px 8px" }}>
          Suivi rentabilité FBA · Fontaines pour animaux
        </div>
      </div>

      <div className="fba-main">
        {tab === "dashboard" && (
          <DashboardTab
            config={config} sales={sales} ads={ads} appro={appro} charges={charges}
            filters={filters} setFilters={setFilters} availableYears={availableYears}
          />
        )}
        {tab === "sales" && (
          <SalesTab config={config} sales={sales}
            onChange={(v) => persist(STORAGE_KEYS.sales, setSales, v)} />
        )}
        {tab === "appro" && (
          <ApproTab config={config} appro={appro}
            onChange={(v) => persist(STORAGE_KEYS.appro, setAppro, v)} />
        )}
        {tab === "ads" && (
          <AdsTab config={config} ads={ads}
            onChange={(v) => persist(STORAGE_KEYS.ads, setAds, v)} />
        )}
        {tab === "charges" && (
          <ChargesTab config={config} charges={charges}
            onChangeCharges={(v) => persist(STORAGE_KEYS.charges, setCharges, v)}
            onChangeConfig={(v) => persist(STORAGE_KEYS.config, setConfig, v)} />
        )}
        {tab === "bilan" && (
          <BilanTab config={config} sales={sales} ads={ads} appro={appro} charges={charges}
            availableYears={availableYears} />
        )}
        {tab === "settings" && (
          <SettingsTab config={config}
            onChange={(v) => persist(STORAGE_KEYS.config, setConfig, v)}
            onExport={exportAllData}
            onImport={importAllData} />
        )}
      </div>
    </div>
  );
}

// ---------- Shared filter helpers ----------
function inPeriod(monthStr, filters) {
  if (yearOf(monthStr) !== Number(filters.year)) return false;
  if (filters.quarter !== "all" && quarterOf(monthStr) !== Number(filters.quarter)) return false;
  return true;
}

function computeSummary(sales, ads, appro, charges, config, filters) {
  const salesInPeriod = sales.filter((s) => inPeriod(s.month, filters));
  const salesInPeriodCountry = salesInPeriod.filter(
    (s) => filters.country === "all" || s.country === filters.country
  );
  const adsInPeriod = ads.filter(
    (a) => inPeriod(a.month, filters) && (filters.country === "all" || a.country === filters.country)
  );
  const approInPeriod = appro.filter((a) => inPeriod(a.date.slice(0, 7), filters));
  const chargesInPeriod = charges.filter((c) => inPeriod(c.month, filters));

  const totalCA = salesInPeriodCountry.reduce((s, x) => s + Number(x.revenueHT || 0), 0);
  const totalCAGlobal = salesInPeriod.reduce((s, x) => s + Number(x.revenueHT || 0), 0);
  const totalUnits = salesInPeriodCountry.reduce((s, x) => s + Number(x.units || 0), 0);
  const totalFees = salesInPeriodCountry.reduce((s, x) => s + Number(x.amazonFees || 0), 0);
  const totalRefunds = salesInPeriodCountry.reduce((s, x) => s + Number(x.refunds || 0), 0);
  const totalAdsSpend = adsInPeriod.reduce((s, x) => s + Number(x.spend || 0), 0);
  const totalAppro = approInPeriod.reduce(
    (s, x) => s + Number(x.quantity || 0) * Number(x.unitCost || 0) + Number(x.shippingCost || 0) + Number(x.customsCost || 0),
    0
  );
  const totalCharges = chargesInPeriod.reduce((s, x) => s + Number(x.amount || 0), 0);
  const cotisationsRate = (Number(config.urssafRate) + Number(config.cfpRate)) / 100;
  const cotisations = totalCAGlobal * cotisationsRate;

  const margeNette = totalCA - totalFees - totalRefunds - totalAdsSpend - totalAppro - totalCharges - cotisations;
  const tacos = totalCA > 0 ? (totalAdsSpend / totalCA) * 100 : 0;
  const margePct = totalCA > 0 ? (margeNette / totalCA) * 100 : 0;

  return {
    salesInPeriodCountry, adsInPeriod, approInPeriod, chargesInPeriod,
    totalCA, totalCAGlobal, totalUnits, totalFees, totalRefunds, totalAdsSpend,
    totalAppro, totalCharges, cotisations, margeNette, tacos, margePct,
  };
}

// ---------- Dashboard ----------
function DashboardTab({ config, sales, ads, appro, charges, filters, setFilters, availableYears }) {
  const summary = useMemo(
    () => computeSummary(sales, ads, appro, charges, config, filters),
    [sales, ads, appro, charges, config, filters]
  );

  const monthlySeries = useMemo(() => {
    const map = {};
    for (let m = 1; m <= 12; m++) {
      const key = `${filters.year}-${String(m).padStart(2, "0")}`;
      map[key] = { month: key, label: MONTH_NAMES[m - 1], CA: 0, Marge: 0 };
    }
    sales.forEach((s) => {
      if (yearOf(s.month) !== Number(filters.year)) return;
      if (filters.country !== "all" && s.country !== filters.country) return;
      if (map[s.month]) map[s.month].CA += Number(s.revenueHT || 0);
    });
    return Object.values(map);
  }, [sales, filters]);

  const byCountry = useMemo(() => {
    const map = {};
    config.countries.forEach((c) => (map[c.code] = { country: c.name, CA: 0 }));
    sales.forEach((s) => {
      if (!inPeriod(s.month, filters)) return;
      if (!map[s.country]) map[s.country] = { country: s.country, CA: 0 };
      map[s.country].CA += Number(s.revenueHT || 0);
    });
    return Object.values(map);
  }, [sales, filters, config]);

  const costBreakdown = useMemo(() => {
    const data = [
      { name: "Frais Amazon", value: summary.totalFees },
      { name: "Publicité", value: summary.totalAdsSpend },
      { name: "Achats / stock", value: summary.totalAppro },
      { name: "Charges fixes", value: summary.totalCharges },
      { name: "Cotisations URSSAF", value: summary.cotisations },
    ].filter((d) => d.value > 0.01);
    return data;
  }, [summary]);

  const byAsin = useMemo(() => {
    const map = {};
    config.asins.forEach((a) => (map[a.id] = { name: a.name, CA: 0, units: 0 }));
    summary.salesInPeriodCountry.forEach((s) => {
      if (!map[s.asin]) map[s.asin] = { name: s.asin, CA: 0, units: 0 };
      map[s.asin].CA += Number(s.revenueHT || 0);
      map[s.asin].units += Number(s.units || 0);
    });
    return Object.values(map).sort((a, b) => b.CA - a.CA);
  }, [summary, config]);

  const COLORS = ["#0e7c86", "#d98b2b", "#8a6fb0", "#c1453b", "#4d6470"];

  return (
    <div>
      <div className="fba-section-title">Vue d'ensemble</div>
      <div className="fba-subtitle">Rentabilité consolidée — ventes, achats, publicité et cotisations</div>

      <div className="fba-filterbar">
        <select className="fba-select" value={filters.year} onChange={(e) => setFilters({ ...filters, year: e.target.value })}>
          {availableYears.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select className="fba-select" value={filters.quarter} onChange={(e) => setFilters({ ...filters, quarter: e.target.value })}>
          <option value="all">Toute l'année</option>
          <option value="1">T1 (jan-mars)</option>
          <option value="2">T2 (avr-juin)</option>
          <option value="3">T3 (juil-sept)</option>
          <option value="4">T4 (oct-déc)</option>
        </select>
        <select className="fba-select" value={filters.country} onChange={(e) => setFilters({ ...filters, country: e.target.value })}>
          <option value="all">Tous pays</option>
          {config.countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
      </div>

      {filters.country !== "all" && (
        <div className="fba-note" style={{ marginBottom: 16 }}>
          <AlertCircle size={14} style={{ marginTop: 2, flexShrink: 0 }} />
          <span>Vue filtrée par pays : les achats/stock, charges fixes et cotisations URSSAF ne sont pas ventilables par pays (dépenses ou obligations globales) — ils sont affichés pour l'ensemble de l'activité sur la période, pas uniquement pour ce pays.</span>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 20 }}>
        <div className="fba-card">
          <div className="fba-kpi-label">Chiffre d'affaires HT</div>
          <div className="fba-kpi-value mono">{fmtEUR(summary.totalCA)}</div>
        </div>
        <div className="fba-card">
          <div className="fba-kpi-label">Marge nette estimée</div>
          <div className="fba-kpi-value mono" style={{ color: summary.margeNette >= 0 ? "#2f8f5b" : "#c1453b" }}>
            {fmtEUR(summary.margeNette)}
          </div>
          <div style={{ fontSize: 11.5, color: "var(--ink-soft)", marginTop: 2 }}>{fmtPct(summary.margePct)} du CA</div>
        </div>
        <div className="fba-card">
          <div className="fba-kpi-label">Cotisations URSSAF (provision)</div>
          <div className="fba-kpi-value mono">{fmtEUR(summary.cotisations)}</div>
          <div style={{ fontSize: 11.5, color: "var(--ink-soft)", marginTop: 2 }}>{(Number(config.urssafRate) + Number(config.cfpRate)).toFixed(1)} % du CA global</div>
        </div>
        <div className="fba-card">
          <div className="fba-kpi-label">TACOS (pub / CA)</div>
          <div className="fba-kpi-value mono">{fmtPct(summary.tacos)}</div>
          <div style={{ fontSize: 11.5, color: "var(--ink-soft)", marginTop: 2 }}>{fmtEUR(summary.totalAdsSpend)} dépensés</div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: 12, marginBottom: 12 }}>
        <div className="fba-card">
          <h3 style={{ fontSize: 14, marginBottom: 10 }}>CA mensuel — {filters.year}</h3>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={monthlySeries}>
              <defs>
                <linearGradient id="caGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0e7c86" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#0e7c86" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e3ece9" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#4d6470" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#4d6470" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Math.round(v / 100) / 10}k`} />
              <Tooltip formatter={(v) => fmtEUR2(v)} />
              <Area type="monotone" dataKey="CA" stroke="#0e7c86" strokeWidth={2} fill="url(#caGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="fba-card">
          <h3 style={{ fontSize: 14, marginBottom: 10 }}>Répartition des coûts</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={costBreakdown} dataKey="value" nameKey="name" innerRadius={45} outerRadius={80} paddingAngle={2}>
                {costBreakdown.map((entry, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v) => fmtEUR2(v)} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div className="fba-card">
          <h3 style={{ fontSize: 14, marginBottom: 10 }}>CA par pays</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={byCountry}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e3ece9" vertical={false} />
              <XAxis dataKey="country" tick={{ fontSize: 11, fill: "#4d6470" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#4d6470" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Math.round(v / 100) / 10}k`} />
              <Tooltip formatter={(v) => fmtEUR2(v)} />
              <Bar dataKey="CA" fill="#0e7c86" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="fba-card">
          <h3 style={{ fontSize: 14, marginBottom: 10 }}>Performance par produit</h3>
          <table className="fba-table">
            <thead><tr><th>Produit</th><th>Unités</th><th>CA HT</th></tr></thead>
            <tbody>
              {byAsin.map((a, i) => (
                <tr key={i}>
                  <td>{a.name}</td>
                  <td className="mono">{a.units}</td>
                  <td className="mono">{fmtEUR2(a.CA)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------- Sales Tab ----------
function SalesTab({ config, sales, onChange }) {
  const [form, setForm] = useState({
    month: thisMonthStr(), country: config.countries[0]?.code || "FR", asin: config.asins[0]?.id || "",
    units: "", revenueHT: "", amazonFees: "", refunds: "",
  });

  const addRow = () => {
    if (!form.revenueHT) return;
    onChange([...sales, { id: uid(), ...form, units: Number(form.units || 0), revenueHT: Number(form.revenueHT), amazonFees: Number(form.amazonFees || 0), refunds: Number(form.refunds || 0) }]);
    setForm({ ...form, units: "", revenueHT: "", amazonFees: "", refunds: "" });
  };
  const removeRow = (id) => onChange(sales.filter((s) => s.id !== id));

  const sorted = [...sales].sort((a, b) => b.month.localeCompare(a.month));

  return (
    <div>
      <div className="fba-section-title">Ventes</div>
      <div className="fba-subtitle">Une ligne par mois / pays / produit. Renseigne le CA HT, les frais Amazon et les remboursements depuis les rapports Seller Central.</div>

      <div className="fba-card" style={{ marginBottom: 18 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr) auto", gap: 8, alignItems: "end" }}>
          <Field label="Mois"><input type="month" className="fba-input" value={form.month} onChange={(e) => setForm({ ...form, month: e.target.value })} /></Field>
          <Field label="Pays">
            <select className="fba-select" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })}>
              {config.countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Produit">
            <select className="fba-select" value={form.asin} onChange={(e) => setForm({ ...form, asin: e.target.value })}>
              {config.asins.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
          <Field label="Unités"><input type="number" className="fba-input" value={form.units} onChange={(e) => setForm({ ...form, units: e.target.value })} /></Field>
          <Field label="CA HT (€)"><input type="number" step="0.01" className="fba-input" value={form.revenueHT} onChange={(e) => setForm({ ...form, revenueHT: e.target.value })} /></Field>
          <Field label="Frais Amazon (€)"><input type="number" step="0.01" className="fba-input" value={form.amazonFees} onChange={(e) => setForm({ ...form, amazonFees: e.target.value })} /></Field>
          <Field label="Remboursements (€)"><input type="number" step="0.01" className="fba-input" value={form.refunds} onChange={(e) => setForm({ ...form, refunds: e.target.value })} /></Field>
          <button className="fba-btn" onClick={addRow}><Plus size={14} />Ajouter</button>
        </div>
      </div>

      <div className="fba-card">
        <table className="fba-table">
          <thead>
            <tr><th>Mois</th><th>Pays</th><th>Produit</th><th>Unités</th><th>CA HT</th><th>Frais Amazon</th><th>Remb.</th><th></th></tr>
          </thead>
          <tbody>
            {sorted.map((s) => (
              <tr key={s.id}>
                <td>{monthLabel(s.month)}</td>
                <td>{config.countries.find((c) => c.code === s.country)?.name || s.country}</td>
                <td>{config.asins.find((a) => a.id === s.asin)?.name || s.asin}</td>
                <td className="mono">{s.units}</td>
                <td className="mono">{fmtEUR2(s.revenueHT)}</td>
                <td className="mono">{fmtEUR2(s.amazonFees)}</td>
                <td className="mono">{fmtEUR2(s.refunds)}</td>
                <td><button className="fba-icon-btn" onClick={() => removeRow(s.id)}><Trash2 size={14} /></button></td>
              </tr>
            ))}
            {sorted.length === 0 && <tr><td colSpan={8} style={{ color: "var(--ink-mute)", textAlign: "center", padding: 20 }}>Aucune vente enregistrée</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------- Appro Tab ----------
function ApproTab({ config, appro, onChange }) {
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10), asin: config.asins[0]?.id || "",
    quantity: "", unitCost: "", shippingCost: "", customsCost: "", supplier: "",
  });

  const addRow = () => {
    if (!form.quantity || !form.unitCost) return;
    onChange([...appro, { id: uid(), ...form, quantity: Number(form.quantity), unitCost: Number(form.unitCost), shippingCost: Number(form.shippingCost || 0), customsCost: Number(form.customsCost || 0) }]);
    setForm({ ...form, quantity: "", unitCost: "", shippingCost: "", customsCost: "" });
  };
  const removeRow = (id) => onChange(appro.filter((a) => a.id !== id));
  const sorted = [...appro].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div>
      <div className="fba-section-title">Achats & approvisionnement</div>
      <div className="fba-subtitle">Chaque commande fournisseur : quantité, coût unitaire, transport et douane. Comptabilisé en dépense au moment de l'achat (logique de trésorerie micro-entreprise).</div>

      <div className="fba-card" style={{ marginBottom: 18 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr) auto", gap: 8, alignItems: "end" }}>
          <Field label="Date"><input type="date" className="fba-input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
          <Field label="Produit">
            <select className="fba-select" value={form.asin} onChange={(e) => setForm({ ...form, asin: e.target.value })}>
              {config.asins.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
          <Field label="Quantité"><input type="number" className="fba-input" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></Field>
          <Field label="Coût unitaire (€)"><input type="number" step="0.01" className="fba-input" value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} /></Field>
          <Field label="Transport (€)"><input type="number" step="0.01" className="fba-input" value={form.shippingCost} onChange={(e) => setForm({ ...form, shippingCost: e.target.value })} /></Field>
          <Field label="Douane (€)"><input type="number" step="0.01" className="fba-input" value={form.customsCost} onChange={(e) => setForm({ ...form, customsCost: e.target.value })} /></Field>
          <button className="fba-btn" onClick={addRow}><Plus size={14} />Ajouter</button>
        </div>
        <div style={{ marginTop: 8 }}>
          <Field label="Fournisseur (optionnel)"><input className="fba-input" style={{ width: 260 }} value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} /></Field>
        </div>
      </div>

      <div className="fba-card">
        <table className="fba-table">
          <thead><tr><th>Date</th><th>Produit</th><th>Qté</th><th>Coût unit.</th><th>Transport</th><th>Douane</th><th>Total</th><th>Fournisseur</th><th></th></tr></thead>
          <tbody>
            {sorted.map((a) => {
              const total = a.quantity * a.unitCost + a.shippingCost + a.customsCost;
              return (
                <tr key={a.id}>
                  <td>{a.date}</td>
                  <td>{config.asins.find((x) => x.id === a.asin)?.name || a.asin}</td>
                  <td className="mono">{a.quantity}</td>
                  <td className="mono">{fmtEUR2(a.unitCost)}</td>
                  <td className="mono">{fmtEUR2(a.shippingCost)}</td>
                  <td className="mono">{fmtEUR2(a.customsCost)}</td>
                  <td className="mono" style={{ fontWeight: 600 }}>{fmtEUR2(total)}</td>
                  <td>{a.supplier}</td>
                  <td><button className="fba-icon-btn" onClick={() => removeRow(a.id)}><Trash2 size={14} /></button></td>
                </tr>
              );
            })}
            {sorted.length === 0 && <tr><td colSpan={9} style={{ color: "var(--ink-mute)", textAlign: "center", padding: 20 }}>Aucun achat enregistré</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------- Ads Tab ----------
function AdsTab({ config, ads, onChange }) {
  const [form, setForm] = useState({ month: thisMonthStr(), country: config.countries[0]?.code || "FR", spend: "", sales: "" });
  const addRow = () => {
    if (!form.spend) return;
    onChange([...ads, { id: uid(), ...form, spend: Number(form.spend), sales: Number(form.sales || 0) }]);
    setForm({ ...form, spend: "", sales: "" });
  };
  const removeRow = (id) => onChange(ads.filter((a) => a.id !== id));
  const sorted = [...ads].sort((a, b) => b.month.localeCompare(a.month));

  return (
    <div>
      <div className="fba-section-title">Publicité (Amazon Ads)</div>
      <div className="fba-subtitle">Dépenses Sponsored Products / Brands par mois et pays. Le "CA généré" (optionnel) permet de calculer un ROAS par campagne.</div>

      <div className="fba-card" style={{ marginBottom: 18 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr) auto", gap: 8, alignItems: "end" }}>
          <Field label="Mois"><input type="month" className="fba-input" value={form.month} onChange={(e) => setForm({ ...form, month: e.target.value })} /></Field>
          <Field label="Pays">
            <select className="fba-select" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })}>
              {config.countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Dépense Ads (€)"><input type="number" step="0.01" className="fba-input" value={form.spend} onChange={(e) => setForm({ ...form, spend: e.target.value })} /></Field>
          <Field label="CA généré (€, optionnel)"><input type="number" step="0.01" className="fba-input" value={form.sales} onChange={(e) => setForm({ ...form, sales: e.target.value })} /></Field>
          <button className="fba-btn" onClick={addRow}><Plus size={14} />Ajouter</button>
        </div>
      </div>

      <div className="fba-card">
        <table className="fba-table">
          <thead><tr><th>Mois</th><th>Pays</th><th>Dépense</th><th>CA généré</th><th>ROAS</th><th></th></tr></thead>
          <tbody>
            {sorted.map((a) => (
              <tr key={a.id}>
                <td>{monthLabel(a.month)}</td>
                <td>{config.countries.find((c) => c.code === a.country)?.name || a.country}</td>
                <td className="mono">{fmtEUR2(a.spend)}</td>
                <td className="mono">{a.sales ? fmtEUR2(a.sales) : "—"}</td>
                <td className="mono">{a.sales ? (a.sales / a.spend).toFixed(2) : "—"}</td>
                <td><button className="fba-icon-btn" onClick={() => removeRow(a.id)}><Trash2 size={14} /></button></td>
              </tr>
            ))}
            {sorted.length === 0 && <tr><td colSpan={6} style={{ color: "var(--ink-mute)", textAlign: "center", padding: 20 }}>Aucune dépense publicitaire enregistrée</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------- Charges Tab ----------
const CHARGE_CATEGORIES = ["Abonnement Amazon", "Logiciel / outil", "Comptable", "Emballage", "Autre"];
function ChargesTab({ config, charges, onChangeCharges, onChangeConfig }) {
  const [form, setForm] = useState({ month: thisMonthStr(), label: "", category: CHARGE_CATEGORIES[0], amount: "" });
  const addRow = () => {
    if (!form.amount || !form.label) return;
    onChangeCharges([...charges, { id: uid(), ...form, amount: Number(form.amount) }]);
    setForm({ ...form, label: "", amount: "" });
  };
  const removeRow = (id) => onChangeCharges(charges.filter((c) => c.id !== id));
  const sorted = [...charges].sort((a, b) => b.month.localeCompare(a.month));

  return (
    <div>
      <div className="fba-section-title">Charges fixes & cotisations</div>
      <div className="fba-subtitle">Abonnement Amazon Professional, logiciels, comptable, etc. Les cotisations URSSAF sont calculées automatiquement sur le CA (voir Paramètres) et n'ont pas besoin d'être saisies ici.</div>

      <div className="fba-card" style={{ marginBottom: 18 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1.5fr 1fr 1fr auto", gap: 8, alignItems: "end" }}>
          <Field label="Mois"><input type="month" className="fba-input" value={form.month} onChange={(e) => setForm({ ...form, month: e.target.value })} /></Field>
          <Field label="Libellé"><input className="fba-input" placeholder="Ex. Abonnement Pro Amazon" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} /></Field>
          <Field label="Catégorie">
            <select className="fba-select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CHARGE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Montant (€)"><input type="number" step="0.01" className="fba-input" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
          <button className="fba-btn" onClick={addRow}><Plus size={14} />Ajouter</button>
        </div>
      </div>

      <div className="fba-card" style={{ marginBottom: 18 }}>
        <table className="fba-table">
          <thead><tr><th>Mois</th><th>Libellé</th><th>Catégorie</th><th>Montant</th><th></th></tr></thead>
          <tbody>
            {sorted.map((c) => (
              <tr key={c.id}>
                <td>{monthLabel(c.month)}</td>
                <td>{c.label}</td>
                <td><span className="fba-badge" style={{ background: "#e3f3f2", color: "#075158" }}>{c.category}</span></td>
                <td className="mono">{fmtEUR2(c.amount)}</td>
                <td><button className="fba-icon-btn" onClick={() => removeRow(c.id)}><Trash2 size={14} /></button></td>
              </tr>
            ))}
            {sorted.length === 0 && <tr><td colSpan={5} style={{ color: "var(--ink-mute)", textAlign: "center", padding: 20 }}>Aucune charge enregistrée</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="fba-card">
        <h3 style={{ fontSize: 14, marginBottom: 10 }}>Cotisations sociales (micro-entreprise)</h3>
        <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
          <Field label="Taux URSSAF (%)"><input type="number" step="0.1" className="fba-input" style={{ width: 90 }} value={config.urssafRate} onChange={(e) => onChangeConfig({ ...config, urssafRate: e.target.value })} /></Field>
          <Field label="Taux CFP (%)"><input type="number" step="0.05" className="fba-input" style={{ width: 90 }} value={config.cfpRate} onChange={(e) => onChangeConfig({ ...config, cfpRate: e.target.value })} /></Field>
          <div style={{ fontSize: 13, color: "var(--ink-soft)" }}>
            Taux total appliqué : <strong className="mono">{(Number(config.urssafRate) + Number(config.cfpRate)).toFixed(2)} %</strong> du CA encaissé (toutes zones confondues)
          </div>
        </div>
        <div className="fba-note" style={{ marginTop: 12 }}>
          <AlertCircle size={14} style={{ marginTop: 2, flexShrink: 0 }} />
          <span>Taux 2026 par défaut pour la vente de marchandises : 12,3 % URSSAF + 0,1 % CFP. Ajuste si tu bénéficies de l'ACRE (taux réduit) ou si les taux évoluent — vérifie toujours sur autoentrepreneur.urssaf.fr.</span>
        </div>
      </div>
    </div>
  );
}

// ---------- Bilan Tab ----------
function BilanTab({ config, sales, ads, appro, charges, availableYears }) {
  const [year, setYear] = useState(availableYears[0] || new Date().getFullYear());

  const quarters = [1, 2, 3, 4].map((q) => {
    const f = { year, quarter: q, country: "all" };
    return { q, ...computeSummary(sales, ads, appro, charges, config, f) };
  });
  const yearTotal = computeSummary(sales, ads, appro, charges, config, { year, quarter: "all", country: "all" });

  const byCountry = useMemo(() => {
    const map = {};
    config.countries.forEach((c) => (map[c.code] = { name: c.name, CA: 0 }));
    sales.filter((s) => yearOf(s.month) === Number(year)).forEach((s) => {
      if (!map[s.country]) map[s.country] = { name: s.country, CA: 0 };
      map[s.country].CA += Number(s.revenueHT || 0);
    });
    return Object.values(map);
  }, [sales, year, config]);

  const baseImposable = yearTotal.totalCAGlobal * (1 - Number(config.abattementIR) / 100);

  const exportCSV = () => {
    const rows = [
      ["Bilan annuel", year],
      [],
      ["Indicateur", "T1", "T2", "T3", "T4", "Total"],
      ["CA HT", ...quarters.map((q) => q.totalCAGlobal.toFixed(2)), yearTotal.totalCAGlobal.toFixed(2)],
      ["Frais Amazon", ...quarters.map((q) => q.totalFees.toFixed(2)), yearTotal.totalFees.toFixed(2)],
      ["Remboursements", ...quarters.map((q) => q.totalRefunds.toFixed(2)), yearTotal.totalRefunds.toFixed(2)],
      ["Publicité", ...quarters.map((q) => q.totalAdsSpend.toFixed(2)), yearTotal.totalAdsSpend.toFixed(2)],
      ["Achats / stock", ...quarters.map((q) => q.totalAppro.toFixed(2)), yearTotal.totalAppro.toFixed(2)],
      ["Charges fixes", ...quarters.map((q) => q.totalCharges.toFixed(2)), yearTotal.totalCharges.toFixed(2)],
      ["Cotisations URSSAF", ...quarters.map((q) => q.cotisations.toFixed(2)), yearTotal.cotisations.toFixed(2)],
      ["Résultat net estimé", ...quarters.map((q) => q.margeNette.toFixed(2)), yearTotal.margeNette.toFixed(2)],
      [],
      ["Base imposable IR (après abattement " + config.abattementIR + "%)", baseImposable.toFixed(2)],
      [],
      ["CA par pays", ...byCountry.map((c) => c.name)],
      ["", ...byCountry.map((c) => c.CA.toFixed(2))],
    ];
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(";")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bilan-${year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="fba-section-title">Bilan annuel</div>
      <div className="fba-subtitle">Synthèse pour ta déclaration et ton comptable. Estimation basée sur tes saisies — à faire valider avant déclaration officielle.</div>

      <div className="fba-filterbar">
        <select className="fba-select" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {availableYears.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <button className="fba-btn ghost" onClick={exportCSV}><Download size={14} />Exporter en CSV</button>
      </div>

      <div className="fba-card" style={{ marginBottom: 16, overflowX: "auto" }}>
        <table className="fba-table">
          <thead>
            <tr><th></th><th>T1</th><th>T2</th><th>T3</th><th>T4</th><th>Total {year}</th></tr>
          </thead>
          <tbody>
            <tr><td>Chiffre d'affaires HT</td>{quarters.map((q) => <td key={q.q} className="mono">{fmtEUR2(q.totalCAGlobal)}</td>)}<td className="mono" style={{ fontWeight: 600 }}>{fmtEUR2(yearTotal.totalCAGlobal)}</td></tr>
            <tr><td>Frais Amazon (commissions + FBA)</td>{quarters.map((q) => <td key={q.q} className="mono">{fmtEUR2(q.totalFees)}</td>)}<td className="mono">{fmtEUR2(yearTotal.totalFees)}</td></tr>
            <tr><td>Remboursements clients</td>{quarters.map((q) => <td key={q.q} className="mono">{fmtEUR2(q.totalRefunds)}</td>)}<td className="mono">{fmtEUR2(yearTotal.totalRefunds)}</td></tr>
            <tr><td>Publicité (Amazon Ads)</td>{quarters.map((q) => <td key={q.q} className="mono">{fmtEUR2(q.totalAdsSpend)}</td>)}<td className="mono">{fmtEUR2(yearTotal.totalAdsSpend)}</td></tr>
            <tr><td>Achats / approvisionnement</td>{quarters.map((q) => <td key={q.q} className="mono">{fmtEUR2(q.totalAppro)}</td>)}<td className="mono">{fmtEUR2(yearTotal.totalAppro)}</td></tr>
            <tr><td>Charges fixes (abonnements, etc.)</td>{quarters.map((q) => <td key={q.q} className="mono">{fmtEUR2(q.totalCharges)}</td>)}<td className="mono">{fmtEUR2(yearTotal.totalCharges)}</td></tr>
            <tr><td>Cotisations URSSAF + CFP</td>{quarters.map((q) => <td key={q.q} className="mono">{fmtEUR2(q.cotisations)}</td>)}<td className="mono">{fmtEUR2(yearTotal.cotisations)}</td></tr>
            <tr style={{ background: "#f6faf9" }}>
              <td style={{ fontWeight: 600 }}>Résultat net estimé</td>
              {quarters.map((q) => <td key={q.q} className="mono" style={{ fontWeight: 600, color: q.margeNette >= 0 ? "#2f8f5b" : "#c1453b" }}>{fmtEUR2(q.margeNette)}</td>)}
              <td className="mono" style={{ fontWeight: 700, color: yearTotal.margeNette >= 0 ? "#2f8f5b" : "#c1453b" }}>{fmtEUR2(yearTotal.margeNette)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div className="fba-card">
          <h3 style={{ fontSize: 14, marginBottom: 10 }}>CA par pays — {year}</h3>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={byCountry}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e3ece9" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#4d6470" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#4d6470" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Math.round(v / 100) / 10}k`} />
              <Tooltip formatter={(v) => fmtEUR2(v)} />
              <Bar dataKey="CA" fill="#0e7c86" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="fba-card">
          <h3 style={{ fontSize: 14, marginBottom: 10 }}>Base imposable à l'impôt sur le revenu</h3>
          <div style={{ fontSize: 13, lineHeight: 1.8 }}>
            <div>CA encaissé {year} : <strong className="mono">{fmtEUR2(yearTotal.totalCAGlobal)}</strong></div>
            <div>Abattement forfaitaire vente ({config.abattementIR} %) : <strong className="mono">-{fmtEUR2(yearTotal.totalCAGlobal * Number(config.abattementIR) / 100)}</strong></div>
            <div style={{ borderTop: "1px solid var(--line)", marginTop: 6, paddingTop: 6, fontWeight: 600 }}>
              Base imposable estimée : <span className="mono">{fmtEUR2(baseImposable)}</span>
            </div>
          </div>
          <div className="fba-note" style={{ marginTop: 12 }}>
            <AlertCircle size={14} style={{ marginTop: 2, flexShrink: 0 }} />
            <span>À reporter sur le formulaire 2042-C PRO (case "vente de marchandises"). Cette estimation ne remplace pas l'avis d'un comptable ; vérifie l'abattement applicable à ta situation exacte.</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Settings Tab ----------
function SettingsTab({ config, onChange, onExport, onImport }) {
  const updateAsin = (id, field, value) => {
    onChange({ ...config, asins: config.asins.map((a) => (a.id === id ? { ...a, [field]: value } : a)) });
  };
  const addAsin = () => {
    onChange({ ...config, asins: [...config.asins, { id: uid(), name: "Nouveau produit", sku: "" }] });
  };
  const removeAsin = (id) => onChange({ ...config, asins: config.asins.filter((a) => a.id !== id) });

  const [newCountry, setNewCountry] = useState("");
  const addCountry = () => {
    if (!newCountry.trim()) return;
    onChange({ ...config, countries: [...config.countries, { code: newCountry.toUpperCase().slice(0, 3), name: newCountry }] });
    setNewCountry("");
  };
  const removeCountry = (code) => onChange({ ...config, countries: config.countries.filter((c) => c.code !== code) });

  return (
    <div>
      <div className="fba-section-title">Paramètres</div>
      <div className="fba-subtitle">Produits, pays et hypothèses de calcul.</div>

      <div className="fba-card" style={{ marginBottom: 16 }}>
        <h3 style={{ fontSize: 14, marginBottom: 10 }}>Produits (ASIN)</h3>
        {config.asins.map((a) => (
          <div key={a.id} style={{ display: "flex", gap: 8, marginBottom: 8, alignItems: "center" }}>
            <input className="fba-input" style={{ flex: 1 }} value={a.name} onChange={(e) => updateAsin(a.id, "name", e.target.value)} />
            <input className="fba-input" style={{ width: 140 }} placeholder="ASIN / SKU" value={a.sku} onChange={(e) => updateAsin(a.id, "sku", e.target.value)} />
            <button className="fba-icon-btn" onClick={() => removeAsin(a.id)}><Trash2 size={14} /></button>
          </div>
        ))}
        <button className="fba-btn ghost" onClick={addAsin}><Plus size={14} />Ajouter un produit</button>
      </div>

      <div className="fba-card" style={{ marginBottom: 16 }}>
        <h3 style={{ fontSize: 14, marginBottom: 10 }}>Pays de vente</h3>
        {config.countries.map((c) => (
          <div key={c.code} style={{ display: "flex", gap: 8, marginBottom: 8, alignItems: "center" }}>
            <span className="fba-badge" style={{ background: "#e3f3f2", color: "#075158", minWidth: 40, textAlign: "center" }}>{c.code}</span>
            <span style={{ flex: 1 }}>{c.name}</span>
            <button className="fba-icon-btn" onClick={() => removeCountry(c.code)}><Trash2 size={14} /></button>
          </div>
        ))}
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <input className="fba-input" placeholder="Ex. Allemagne" value={newCountry} onChange={(e) => setNewCountry(e.target.value)} />
          <button className="fba-btn ghost" onClick={addCountry}><Plus size={14} />Ajouter un pays</button>
        </div>
      </div>

      <div className="fba-card" style={{ marginBottom: 16 }}>
        <h3 style={{ fontSize: 14, marginBottom: 10 }}>Fiscalité</h3>
        <div style={{ display: "flex", gap: 24, alignItems: "center", flexWrap: "wrap" }}>
          <Field label="Abattement forfaitaire IR (%)"><input type="number" className="fba-input" style={{ width: 90 }} value={config.abattementIR} onChange={(e) => onChange({ ...config, abattementIR: e.target.value })} /></Field>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
            <input type="checkbox" checked={config.tvaEnabled} onChange={(e) => onChange({ ...config, tvaEnabled: e.target.checked })} />
            Activer le suivi de la TVA (OSS) — à activer quand tu dépasseras le seuil de franchise
          </label>
        </div>
        {config.tvaEnabled && (
          <div className="fba-note" style={{ marginTop: 12 }}>
            <AlertCircle size={14} style={{ marginTop: 2, flexShrink: 0 }} />
            <span>Suivi TVA activé : pense à saisir tes CA en hors-taxe partout et à tenir un registre séparé de la TVA collectée par pays (taux différents en FR/BE/IT/ES). Ce dashboard suit le CA HT ; la déclaration OSS se fait sur le portail dédié.</span>
          </div>
        )}
      </div>
      <div className="fba-card">
        <h3 style={{ fontSize: 14, marginBottom: 10 }}>Sauvegarde des données</h3>
        <div className="fba-note" style={{ marginBottom: 12 }}>
          <AlertCircle size={14} style={{ marginTop: 2, flexShrink: 0 }} />
          <span>Les données sont stockées uniquement dans ce navigateur. Exporte régulièrement une sauvegarde JSON pour ne rien perdre (vidage du cache, changement d'ordinateur...).</span>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button className="fba-btn" onClick={onExport}><Download size={14} />Exporter une sauvegarde</button>
          <label className="fba-btn ghost" style={{ cursor: "pointer" }}>
            Restaurer une sauvegarde
            <input type="file" accept="application/json" style={{ display: "none" }}
              onChange={(e) => e.target.files[0] && onImport(e.target.files[0])} />
          </label>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11.5, color: "var(--ink-soft, #4d6470)", fontWeight: 500 }}>
      {label}
      {children}
    </label>
  );
}
