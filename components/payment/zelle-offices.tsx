'use client';

import { usePaymentOffice } from './office-selection';
import { useState } from 'react';
import Image from 'next/image';
import { Check, Copy, ScanLine } from 'lucide-react';
import type { Locale } from '@/i18n/routing';
import type { PaymentOffice, PaymentContent } from '@/lib/payment';
import { paymentCopy } from '@/lib/payment-copy';
import paymentBankDetails from '@/content/payment/bank-details.json';
import type { ZelleInstructions as Transfer } from '@/lib/customer-status/payment';
import styles from '@/app/[locale]/payment/payment.module.css';

const offices: PaymentOffice[] = ['miami', 'california', 'boston', 'nyc'];
const messages = {
  zh: {
    amount: '应付金额',
    memo: '转账备注',
    copy: '复制',
    copied: '已复制',
    manual: '请手动复制',
    test: '测试模式，请勿实际转账。',
    scan: '扫码付款',
    manualTitle: '使用 Zelle 邮箱手动转账',
    steps: [
      '在手机银行中打开 Zelle。',
      '扫描二维码，核对收款人信息。',
      '输入账单金额，确认后转账。',
    ],
    orderStep: '填写上方金额和备注，确认后转账。',
    back: '转账后请返回本页，点击“我已完成转账”，由办公室核对到账。',
    include: '请将此识别码填入 Zelle 备注栏，方便办公室核对到账。',
  },
  en: {
    amount: 'Amount due',
    memo: 'Payment memo',
    copy: 'Copy',
    copied: 'Copied',
    manual: 'Copy manually',
    test: 'Test only. Do not send money.',
    scan: 'Pay by QR Code',
    manualTitle: 'Enter the Recipient Manually',
    steps: [
      'Open Zelle in your mobile banking app.',
      'Scan the QR code and verify the recipient.',
      'Enter the amount on your invoice, review and send.',
    ],
    orderStep: 'Enter the amount above, add the payment memo, review and send.',
    back: 'Return here after sending and select “I sent the transfer” for office verification.',
    include: 'Add this code to the Zelle memo so your office can match the payment to your application.',
  },
  es: {
    amount: 'Importe a pagar',
    memo: 'Referencia de pago',
    copy: 'Copiar',
    copied: 'Copiado',
    manual: 'Copie manualmente',
    test: 'Solo para pruebas. No envíe dinero.',
    scan: 'Pagar con código QR',
    manualTitle: 'Ingresar los datos del destinatario manualmente',
    steps: [
      'Abra Zelle en la aplicación móvil de su banco.',
      'Escanee el código QR y verifique el destinatario.',
      'Ingrese el importe de su factura, revise los datos y envíe el pago.',
    ],
    orderStep: 'Ingrese el importe y la referencia indicados arriba, revise los datos y envíe el pago.',
    back: 'Después de enviar el pago, vuelva aquí y seleccione “Ya hice la transferencia” para que su oficina lo verifique.',
    include: 'Incluya este código en la referencia de Zelle para que su oficina pueda identificar el pago.',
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
  | { order: Transfer; amountDue: string; onOffice?: never }
  | { order?: never; amountDue?: never; onOffice: (office: PaymentOffice) => void }
);
export function ZelleInstructions({ locale, office, order, amountDue, onOffice }: Props) {
  const copy: PaymentContent['alternatives'] = paymentCopy[locale].alternatives;
  const t = messages[locale];
  const details = paymentBankDetails.zelle,
    recipient = details.offices[office];
  const email = order?.email ?? recipient.email;
  const business = order?.businessName ?? details.businessName;
  // The bank-issued image identifies one recipient. Never substitute it for another office.
  const qr =
    (office === 'miami' || office === 'california') &&
    (!order || order.test === false) &&
    email === recipient.email &&
    email === 'info@aet21.com';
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
        </dl>
        {order && (
          <div className={styles.transfer}>
            <dl>
              <div>
                <dt>{t.amount}</dt>
                <dd className={styles.transferAmount}>{amountDue}</dd>
              </div>
              <div>
                <dt>{t.memo}</dt>
                <dd>
                  <CopyValue key={order.memo} label={t.memo} locale={locale} value={order.memo} />
                </dd>
              </div>
            </dl>
            <p>{t.include}</p>
          </div>
        )}
        {qr && (
          <div className={styles.zelleQr}>
            <h4><ScanLine size={22} aria-hidden="true" />{t.scan}</h4>
            <Image
              className={styles.qrImage}
              src="/payment/zelle-info.png"
              width={216}
              height={216}
              alt={'Zelle QR · ' + email}
              unoptimized
            />
            <ol>
              <li>{t.steps[0]}</li>
              <li>{t.steps[1]}</li>
              <li>{order ? t.orderStep : t.steps[2]}</li>
            </ol>
          </div>
        )}
      </div>
      <div className={styles.instructionCard}>
        <h3>{qr ? t.manualTitle : copy.stepsTitle}</h3>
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
