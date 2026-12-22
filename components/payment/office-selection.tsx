'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import type { PaymentOffice } from '@/lib/payment';

type Office = PaymentOffice | '';
const Selection = createContext<{ office: Office; setOffice: (office: Office) => void } | null>(null);

// Only the standalone Payment page lets a customer choose the handling office.
export function PaymentOfficeSelection({ children }: { children: ReactNode }) {
  const [office, setOffice] = useState<Office>('');
  return <Selection.Provider value={{ office, setOffice }}>{children}</Selection.Provider>;
}

export function usePaymentOffice() {
  const selection = useContext(Selection);
  if (!selection) throw new Error('Payment office selection is missing');
  return selection;
}
