import { Search } from "lucide-react";
import { ALL_18_CATEGORIES } from "../../../shared/constants/categories.js";

export default function RosterFilters({
  stats,
  statusFilter,
  categoryFilter,
  searchInput,
  onStatusChange,
  onCategoryChange,
  onSearchChange
}) {
  const pills = [
    { key: "all", label: `All (${stats?.total ?? 0})` },
    { key: "confirmed", label: `✓ Confirmed (${stats?.confirmed ?? 0})` },
    { key: "pending", label: `Pending (${stats?.pending ?? 0})` },
    { key: "absent", label: `Not Coming (${stats?.absent ?? 0})` },
    { key: "rejected", label: `Rejected (${stats?.rejected ?? 0})` }
  ];

  return (
    <>
      <div className="pill-filters">
        {pills.map((pill) => (
          <button
            key={pill.key}
            type="button"
            className={`pill-filter-btn ${statusFilter === pill.key ? "active" : ""}`}
            onClick={() => onStatusChange(pill.key)}
          >
            {pill.label}
          </button>
        ))}
      </div>

      <div className="filter-bar">
        <div className="input-wrap">
          <span className="input-icon">
            <Search size={15} />
          </span>
          <input
            type="text"
            className="input-with-icon"
            placeholder="Search by student name or ID (e.g. G601)..."
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>

        <select value={categoryFilter} onChange={(e) => onCategoryChange(e.target.value)}>
          <option value="all">All 18 Categories</option>
          {ALL_18_CATEGORIES.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.label}
            </option>
          ))}
        </select>

        <select value={statusFilter} onChange={(e) => onStatusChange(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="confirmed">Confirmed (Tick)</option>
          <option value="pending">Pending Verification</option>
          <option value="absent">Not Coming / Absent</option>
          <option value="rejected">Rejected Players</option>
        </select>
      </div>
    </>
  );
}
