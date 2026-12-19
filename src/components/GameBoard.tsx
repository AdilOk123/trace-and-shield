import type { TxStep } from "@/lib/types";
import SourceLane from "./SourceLane";
import TransitLane from "./TransitLane";
import DestinationLane from "./DestinationLane";

export default function GameBoard({
  budget,
  pool,
  destination,
  target,
  transactions,
  audit,
}: {
  budget: number;
  pool: number;
  destination: number;
  target: number;
  transactions: TxStep[];
  audit: boolean;
}) {
  return (
    <div className="game-board">
      <SourceLane balance={budget} transactions={transactions} />
      <TransitLane balance={pool} transactions={transactions} audit={audit} />
      <DestinationLane balance={destination} target={target} transactions={transactions} />
    </div>
  );
}
