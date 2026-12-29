import { useState, type InputHTMLAttributes } from "react";
import { groupThousands, moneyDigits } from "../lib/money";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange"> & {
  value: string | number;
  onChange: (digits: string) => void;
  signed?: boolean;
};

export function MoneyInput({ value, onChange, signed = false, ...props }: Props) {
  // Tanda minus yang belum diikuti angka belum bisa disimpan sebagai bilangan.
  const [minus, setMinus] = useState(false);
  return <input
    {...props}
    type="text"
    inputMode={signed ? "text" : "numeric"}
    value={minus ? "-" : groupThousands(String(value))}
    onChange={e => {
      const next = moneyDigits(e.target.value, signed);
      setMinus(next === "-");
      onChange(next === "-" ? "0" : next);
    }}
  />;
}
