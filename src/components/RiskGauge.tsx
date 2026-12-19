import { RISK_DISCLAIMER } from "@/lib/scoring";

export default function RiskGauge({ risk, limit }: { risk: number; limit: number }) {
  const tone = risk > limit ? "danger" : risk > limit * 0.6 ? "warning" : "safe";
  return (
    <div className={`risk-gauge ${tone}`}>
      <div className="risk-label"><span>Exposure</span><strong>{risk}%</strong></div>
      <div className="risk-track"><div style={{ width: `${Math.min(risk, 100)}%` }} /></div>
      <div className="risk-limit">Limit {limit}%</div>
      <p className="risk-disclaimer">{RISK_DISCLAIMER}</p>
    </div>
  );
}
