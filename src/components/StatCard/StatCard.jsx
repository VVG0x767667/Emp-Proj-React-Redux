import './StatCard.css'

/**
 * Stat card — oversized Fraunces numeral on a paper card with a ruled top
 * edge (The Ledger signature). Purely presentational; every value is
 * derived from live store data by the caller (never mocked — §10).
 */
export default function StatCard({ label, value, hint }) {
  return (
    <div className="stat-card">
      <span className="stat-card__label">{label}</span>
      <span className="stat-card__value">{value}</span>
      {hint ? <span className="stat-card__hint">{hint}</span> : null}
    </div>
  )
}