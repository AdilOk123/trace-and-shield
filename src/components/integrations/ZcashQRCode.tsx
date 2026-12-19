"use client";
import { QRCodeSVG } from "qrcode.react";

export interface ZcashQRProps {
  address?: string;
  amount?: number;
  memo?: string;
  label?: string;
  message?: string;
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > 512) throw new Error("Memo exceeds 512 bytes");
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function buildZip321Uri(p: Required<Pick<ZcashQRProps, "address">> & ZcashQRProps): string {
  const params: string[] = [];
  if (p.amount !== undefined && p.amount > 0) {
    params.push(`amount=${p.amount.toFixed(8).replace(/0+$/, "").replace(/\.$/, "")}`);
  }
  if (p.memo && isShielded(p.address)) params.push(`memo=${toBase64Url(p.memo)}`);
  if (p.label) params.push(`label=${encodeURIComponent(p.label)}`);
  if (p.message) params.push(`message=${encodeURIComponent(p.message)}`);
  return `zcash:${p.address}${params.length ? "?" + params.join("&") : ""}`;
}

const isShielded = (a: string) => /^(u1|utest1|zs1|ztestsapling1)[a-zA-Z0-9]{20,}$/.test(a);
const looksLikeAddress = (a: string) =>
  isShielded(a) || /^(t1|t3|tm)[a-zA-Z0-9]{20,}$/.test(a);

export default function ZcashQRCode(props: ZcashQRProps) {
  const address = props.address ?? process.env.NEXT_PUBLIC_ZCASH_ADDRESS ?? "";
  const rawAmount = props.amount ?? Number(process.env.NEXT_PUBLIC_ZCASH_AMOUNT ?? 0.01);
  const amount = Number.isFinite(rawAmount) && rawAmount > 0 ? rawAmount : undefined;
  const memo = props.memo ?? process.env.NEXT_PUBLIC_ZCASH_MEMO;

  if (!address || !looksLikeAddress(address)) {
    return (
      <div className="rounded border border-amber-500 p-4 text-amber-400">
        Tip address is not configured. Set NEXT_PUBLIC_ZCASH_ADDRESS.
      </div>
    );
  }

  let uri: string;
  try {
    uri = buildZip321Uri({ address, amount, memo, label: props.label ?? "Trace & Shield", message: props.message });
  } catch {
    return <div className="text-amber-400">Invalid tip configuration.</div>;
  }

  return (
    <div className="flex flex-col items-center gap-3 rounded border border-emerald-500 p-4">
      <p className="font-semibold text-emerald-400">Tip the developers with ZEC</p>
      <div className="bg-white p-2">
        <QRCodeSVG value={uri} size={176} />
      </div>
      {amount !== undefined && <p className="text-sm">Amount: {amount} ZEC</p>}
      <p className="max-w-xs break-all text-xs opacity-70">{address}</p>
    </div>
  );
}