import RiskGauge from "./RiskGauge";

interface GameHUDProps {
  amount: number;
  onAmount: (value: number) => void;
  split: number;
  onSplit: (value: number) => void;
  onShield: () => void;
  onUnshield: () => void;
  onWait: (ticks: number) => void;
  onRotate: () => void;
  budget: number;
  pool: number;
  actions: number;
  tick: number;
  tickLimit: number;
  risk: number;
  riskLimit: number;
  disabled: boolean;
  destinationAddress?: string;
}

export default function GameHUD(props: GameHUDProps) {
  return (
    <aside className="game-hud">
      <div className="hud-section">
        <span className="hud-kicker">Amount protocol</span>
        <div className="amount-row">
          <button onClick={() => props.onAmount(Math.max(5, props.amount - 5))}>-</button>
          <strong>{props.amount}</strong>
          <button onClick={() => props.onAmount(props.amount + 5)}>+</button>
        </div>

        {props.destinationAddress && (
          <div className="destination-address">
            <span>Destination</span>
            <code>{props.destinationAddress}</code>
          </div>
        )}
        <div className="split-row">
          <span>Split</span>
          {[1, 2, 3, 4].map((count) => (
            <button className={props.split === count ? "active" : ""} onClick={() => props.onSplit(count)} key={count}>{count}</button>
          ))}
        </div>
      </div>

      <div className="hud-actions">
        <button className="action-primary" onClick={props.onShield} disabled={props.disabled}>Shield transfer</button>
        <button onClick={props.onUnshield} disabled={props.disabled}>Unshield</button>
        <div className="wait-actions">
          {[1, 2, 3, 5].map((ticks) => (
            <button onClick={() => props.onWait(ticks)} disabled={props.disabled} key={ticks}>Wait {ticks}</button>
          ))}
        </div>
        <button onClick={props.onRotate} disabled={props.disabled}>Rotate address</button>
      </div>

      <RiskGauge risk={props.risk} limit={props.riskLimit} />
      <div className="hud-stats">
        <div><span>Budget</span><strong>{props.budget}</strong></div>
        <div><span>Pool</span><strong>{props.pool}</strong></div>
        <div><span>Moves</span><strong>{props.actions}</strong></div>
        <div><span>Tick</span><strong>{props.tick}/{props.tickLimit}</strong></div>
      </div>
    </aside>
  );
}
