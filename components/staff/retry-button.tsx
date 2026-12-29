'use client';

import { RotateCcw } from 'lucide-react';
import s from './auth.module.css';

export default function RetryButton() {
  return (
    <button type="button" className={s.submit} onClick={() => window.location.reload()}>
      Try again<RotateCcw size={17} />
    </button>
  );
}
