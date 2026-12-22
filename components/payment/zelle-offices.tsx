'use client';

import { usePaymentOffice } from './office-selection';
import { useState } from 'react';
import Image from 'next/image';
import { Check, Copy } from 'lucide-react';
import type { Locale } from '@/i18n/routing';
import type { PaymentOffice, PaymentContent } from '@/lib/payment';
import { paymentCopy } from '@/lib/payment-copy';
import paymentBankDetails from '@/content/payment/bank-details.json';
import type { ZelleInstructions as Transfer } from '@/lib/customer-status/payment';
import styles from '@/app/[locale]/payment/payment.module.css';

const offices: PaymentOffice[] = ['miami', 'california', 'boston', 'nyc'];
const messages = {
  zh: {
    memo: '转账备注',
    copy: '复制',
    copied: '已复制',
    manual: '请手动复制',
    test: '测试模式，请勿实际转账。',
    scan: '也可以扫码付款',
    steps: [
      '打开银行手机应用，进入 Zelle。',
      '使用 Zelle 扫码功能扫描此二维码。',
      '核对收款人，输入金额并发送付款。',
    ],
    back: '转账后请返回本页，点击“我已完成转账”，由办公室核对到账。',
    include: '请在转账备注中填写上方识别码，以便办公室匹配申请。',
  },
  en: {
    memo: 'Payment memo',
    copy: 'Copy',
    copied: 'Copied',
    manual: 'Copy manually',
    test: 'Test only. Do not send money.',
    scan: 'Or pay by QR code',
    steps: [
      'Open Zelle in your mobile banking app.',
      'Use the Zelle scanner to scan this code.',
      'Check the recipient, enter the amount and send.',
    ],
    back: 'Return here after sending and select “I sent the transfer” for office verification.',
    include: 'Include the code above in the memo so your office can match this payment.',
  },
  es: {
    memo: 'Referencia de pago',
    copy: 'Copiar',
    copied: 'Copiado',
    manual: 'Copie manualmente',
    test: 'Solo para pruebas. No envíe dinero.',
    scan: 'También puede pagar con código QR',
    steps: [
      'Abra Zelle en la aplicación móvil de su banco.',
      'Escanee este código con el lector de Zelle.',
      'Verifique el destinatario, ingrese el importe y envíe.',
    ],
    back: 'Después de enviar el pago, vuelva aquí y seleccione “Ya hice la transferencia” para que su oficina lo verifique.',
    include: 'Incluya el código anterior en la referencia para que su oficina pueda identificar el pago.',
  },
};

function CopyValue({ value, locale, label }: { value: string; locale: Locale; label: string }) {
  const t = messages[locale];
  const [result, setResult] = useState<'copied' | 'manual' | null>(null);
  return (
    <div className={styles.copyValue}>
      <strong>{value}</strong>
      <button
        type="button"
        aria-label={t.copy + ' ' + label}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setResult('copied');
          } catch {
            setResult('manual');
          }
        }}
      >
        {result === 'copied' ? <Check size={15} /> : <Copy size={15} />}{' '}
        <span aria-live="polite">{result ? t[result] : t.copy}</span>
      </button>
    </div>
  );
}

export function ZelleOffices({ locale }: { locale: Locale }) {
  const { office, setOffice } = usePaymentOffice();
  return <ZelleInstructions locale={locale} office={office || 'miami'} onOffice={setOffice} />;
}

type Props = { locale: Locale; office: PaymentOffice } & (
  { order: Transfer; onOffice?: never } | { order?: never; onOffice: (office: PaymentOffice) => void }
);
export function ZelleInstructions({ locale, office, order, onOffice }: Props) {
  const copy: PaymentContent['alternatives'] = paymentCopy[locale].alternatives;
  const t = messages[locale];
  const details = paymentBankDetails.zelle,
    recipient = details.offices[office];
  const email = order?.email ?? recipient.email;
  const business = order?.businessName ?? details.businessName;
  const qr = !order?.test && email === 'info@aet21.com';
  return (
    <div className={styles.zelle}>
      <div className={styles.instructionCard}>
        <h3>
          {copy.bankTitle}
          {order && ' · ' + copy.offices[office]}
        </h3>
        {onOffice && (
          <>
            <p id="zelle-office-label" className={styles.officeLabel}>
              {copy.selectOffice}
            </p>
            <div className={styles.officeButtons} role="group" aria-labelledby="zelle-office-label">
              {offices.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={office === value}
                  aria-controls="zelle-bank-info"
                  onClick={() => onOffice(value)}
                >
                  {copy.offices[value]}
                </button>
              ))}
            </div>
          </>
        )}
        {order?.test && (
          <p role="status">
            <strong>{t.test}</strong>
          </p>
        )}
        <dl id="zelle-bank-info" className={styles.bankDetails} aria-live="polite">
          {!order?.test && (
            <div>
              <dt>{copy.fields['Bank Name']}</dt>
              <dd>{recipient.bank}</dd>
            </div>
          )}
          <div>
            <dt>{copy.businessName}</dt>
            <dd>{business}</dd>
          </div>
          <div>
            <dt>{copy.zelleEmail}</dt>
            <dd>
              <CopyValue key={email} label={copy.zelleEmail} locale={locale} value={email} />
            </dd>
          </div>
          {order && (
            <div>
              <dt>{t.memo}</dt>
              <dd>
                <CopyValue key={order.memo} label={t.memo} locale={locale} value={order.memo} />
              </dd>
            </div>
          )}
        </dl>
        {order && <p className={styles.memoNote}>{t.include}</p>}
        {qr && (
          <div className={styles.zelleQr}>
            <Image
              src="/payment/zelle-info.png"
              width={192}
              height={192}
              alt={'Zelle QR · ' + email}
              unoptimized
            />
            <div>
              <h4>{t.scan}</h4>
              <ol className={styles.steps}>
                {t.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>
      <div className={styles.instructionCard}>
        <h3>{copy.stepsTitle}</h3>
        <ol className={styles.steps}>
          {copy.steps.map((step, i) => (
            <li key={step}>
              {step.replace(details.businessName, business)}
              {i === 2 && ' ' + business + ' · ' + email}
              {i === 4 && order && ' ' + t.memo + ' · ' + order.memo}
            </li>
          ))}
        </ol>
        <p className={styles.note}>
          <strong>{copy.noteLabel}</strong> {copy.note}{' '}
          <a href="https://www.zellepay.com/get-started" target="_blank" rel="noopener noreferrer">
            Zelle
          </a>
        </p>
      </div>
      {order && <p>{t.back}</p>}
    </div>
  );
}
