"use client";

import { Eye, EyeOff } from "lucide-react";
import { useId, useState } from "react";

interface Props {
  label: string;
  name: string;
  autoComplete: "current-password" | "new-password";
  value?: string;
  onChange?: (value: string) => void;
}

/** O limite da senha (72 bytes, do bcrypt) e o teto de quem só digita a que já tem. */
const MAX = { "new-password": 72, "current-password": 256 } as const;

export function PasswordInput({ label, name, autoComplete, value, onChange }: Props) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          className="field pr-12"
          type={visible ? "text" : "password"}
          name={name}
          autoComplete={autoComplete}
          maxLength={MAX[autoComplete]}
          value={value}
          onChange={onChange && ((e) => onChange(e.target.value))}
          onKeyUp={(e) => setCapsLock(e.getModifierState("CapsLock"))}
          required
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-md text-ink-muted"
        >
          <Icon aria-hidden className="size-5" strokeWidth={1.75} />
        </button>
      </div>
      {capsLock && <p className="text-[0.8125rem] text-warning">Caps Lock está ligado.</p>}
    </div>
  );
}
