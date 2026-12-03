export default function CategoriesOverviewTab({ data, isLoading }) {
  if (isLoading) {
    return <div className="empty-state">Loading 18 categories overview...</div>;
  }

  const girls = data?.girls || [];
  const boys = data?.boys || [];

  function renderCategoryCards(items) {
    return items.map((cat) => (
      <div className="cat-card" key={cat.id}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "6px"
          }}
        >
          <span className={`badge ${cat.gender === "Girl" ? "badge-girl" : "badge-boy"}`}>
            {cat.label}
          </span>
          <span className="muted" style={{ fontSize: "11px", fontWeight: 700 }}>
            <code>
              {cat.gender === "Girl" ? "G" : "B"}
              {String(cat.minAge).padStart(2, "0")}xx
            </code>
          </span>
        </div>
        <div style={{ fontSize: "23px", fontWeight: 800, marginTop: "9px" }}>
          {cat.total}{" "}
          <span className="muted" style={{ fontSize: "12px", fontWeight: 500 }}>
            students
          </span>
        </div>
        <div className="muted" style={{ fontSize: "12px" }}>
          {cat.confirmed} confirmed ({cat.confirmedPercent}%)
        </div>
        <div className="mini-bar">
          <div className="mini-bar-fill" style={{ width: `${cat.confirmedPercent}%` }} />
        </div>
      </div>
    ));
  }

  return (
    <div>
      <div className="muted" style={{ marginBottom: "8px" }}>
        All 18 age-and-gender categories (9 Girls + 9 Boys covering Age 7 up to Age 15).
      </div>

      <div className="cat-section-title" style={{ color: "#9d174d" }}>
        <span className="badge badge-girl">9 Girls Categories</span>
      </div>
      <div className="cat-grid">{renderCategoryCards(girls)}</div>

      <div className="cat-section-title" style={{ color: "#1e40af", marginTop: "20px" }}>
        <span className="badge badge-boy">9 Boys Categories</span>
      </div>
      <div className="cat-grid">{renderCategoryCards(boys)}</div>
    </div>
  );
}
