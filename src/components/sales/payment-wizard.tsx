"use client";

import { useMemo, useState } from "react";
import { formatISO } from "date-fns";
import {
  Alert,
  Field,
  FormGrid,
  btnPrimaryClass,
  btnSecondaryClass,
  fieldInputClass,
} from "@/components/ui/primitives";
import type { CashlessPaymentDetails } from "@/lib/orders/settle-order";
import type {
  CashlessChannel,
  InstallmentFrequency,
  OrderSettlementType,
} from "@/types/firestore";

const SETTLEMENT_OPTIONS: {
  key: OrderSettlementType;
  label: string;
  hint: string;
}[] = [
  {
    key: "cash",
    label: "Cash",
    hint: "Full payment now — create payment + receipt",
  },
  {
    key: "cashless",
    label: "Cashless",
    hint: "Mobile money or bank transfer — capture payment details",
  },
  {
    key: "installment",
    label: "Installment plan",
    hint: "Schedule payments over time",
  },
  {
    key: "credit",
    label: "On credit",
    hint: "Customer owes the balance — invoice without collecting cash",
  },
];

const CASHLESS_CHANNELS: {
  key: CashlessChannel;
  label: string;
  hint: string;
}[] = [
  {
    key: "mobile_money",
    label: "Mobile money",
    hint: "MTN, Airtel, or other mobile wallet",
  },
  {
    key: "bank_transfer",
    label: "Bank",
    hint: "Bank deposit or transfer",
  },
];

const MM_PROVIDERS = ["MTN", "Airtel", "Other"] as const;

export type PaymentWizardValues = {
  settlement: OrderSettlementType;
  downPayment: number;
  installments: number;
  frequency: InstallmentFrequency;
  startDate: string;
  cashless?: CashlessPaymentDetails;
};

export function PaymentWizard({
  open,
  title,
  subtitle,
  total,
  customerLabel,
  submitting,
  error,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  total: number;
  customerLabel: string;
  submitting?: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: (values: PaymentWizardValues) => void | Promise<void>;
}) {
  const [settlement, setSettlement] = useState<OrderSettlementType>("cash");
  const [downPayment, setDownPayment] = useState(0);
  const [installments, setInstallments] = useState(3);
  const [frequency, setFrequency] = useState<InstallmentFrequency>("monthly");
  const [startDate, setStartDate] = useState(
    formatISO(new Date(), { representation: "date" }),
  );
  const [cashlessChannel, setCashlessChannel] =
    useState<CashlessChannel>("mobile_money");
  const [mmProvider, setMmProvider] = useState<string>("MTN");
  const [payerPhone, setPayerPhone] = useState("");
  const [payerName, setPayerName] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountName, setAccountName] = useState("");
  const [reference, setReference] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const balanceAfterDown = useMemo(
    () => Math.max(0, total - downPayment),
    [total, downPayment],
  );

  if (!open) return null;

  async function submit() {
    setLocalError(null);
    if (total < 0) {
      setLocalError("Order total is invalid.");
      return;
    }
    if (settlement === "installment") {
      if (downPayment < 0 || downPayment > total) {
        setLocalError("Down payment must be between 0 and the order total.");
        return;
      }
      if (installments < 1) {
        setLocalError("Enter at least 1 installment.");
        return;
      }
    }

    let cashless: CashlessPaymentDetails | undefined;
    if (settlement === "cashless") {
      if (!reference.trim()) {
        setLocalError("Enter the transaction / payment reference.");
        return;
      }
      if (cashlessChannel === "mobile_money") {
        if (!payerPhone.trim()) {
          setLocalError("Enter the mobile money phone number.");
          return;
        }
        if (!mmProvider.trim()) {
          setLocalError("Select a mobile money provider.");
          return;
        }
      }
      if (cashlessChannel === "bank_transfer") {
        if (!bankName.trim()) {
          setLocalError("Enter the bank name.");
          return;
        }
        if (!accountName.trim()) {
          setLocalError("Enter the account / payer name.");
          return;
        }
      }
      cashless = {
        channel: cashlessChannel,
        reference: reference.trim(),
        ...(cashlessChannel === "mobile_money"
          ? {
              mobileMoneyProvider: mmProvider.trim(),
              payerPhone: payerPhone.trim(),
              ...(payerName.trim() ? { payerName: payerName.trim() } : {}),
            }
          : {
              bankName: bankName.trim(),
              accountName: accountName.trim(),
            }),
      };
    }

    await onConfirm({
      settlement,
      downPayment,
      installments,
      frequency,
      startDate,
      ...(cashless ? { cashless } : {}),
    });
  }

  const displayError = localError || error;
  const confirmLabel =
    settlement === "cash"
      ? "Confirm cash payment"
      : settlement === "cashless"
        ? cashlessChannel === "mobile_money"
          ? "Confirm mobile money"
          : "Confirm bank payment"
        : settlement === "credit"
          ? "Confirm on credit"
          : "Confirm installment plan";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-wizard-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--lf-border)] bg-[var(--lf-panel)] shadow-[var(--shadow-medium)]">
        <div className="border-b border-[var(--lf-border)] px-5 py-4">
          <h2
            id="payment-wizard-title"
            className="text-lg font-semibold text-[var(--lf-ink)]"
          >
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-1 text-sm text-[var(--lf-muted)]">{subtitle}</p>
          ) : null}
        </div>

        <div className="space-y-4 px-5 py-4">
          <div className="grid gap-1 rounded-xl bg-[var(--lf-cream-dark)]/50 px-3 py-3 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-[var(--lf-muted)]">Customer</span>
              <span className="font-medium text-[var(--lf-ink)]">
                {customerLabel}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[var(--lf-muted)]">Total</span>
              <span className="text-base font-semibold text-[var(--lf-ink)]">
                UGX {total.toLocaleString()}
              </span>
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-medium text-[var(--lf-ink)]">
              Payment option
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SETTLEMENT_OPTIONS.map((opt) => {
                const active = settlement === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setSettlement(opt.key)}
                    aria-pressed={active}
                    className={`flex flex-col gap-1 rounded-xl border p-3 text-left transition-all ${
                      active
                        ? "border-[var(--lf-accent)] bg-[var(--lf-accent-soft)] shadow-[var(--shadow-soft)]"
                        : "border-[var(--lf-border)] bg-white hover:border-[var(--lf-accent)]/40"
                    }`}
                  >
                    <span className="text-sm font-semibold text-[var(--lf-ink)]">
                      {opt.label}
                    </span>
                    <span className="text-[11px] text-[var(--lf-muted)]">
                      {opt.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {settlement === "cashless" ? (
            <div className="space-y-3 rounded-xl border border-[var(--lf-border)] p-3">
              <p className="text-sm font-medium text-[var(--lf-ink)]">
                Cashless method
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {CASHLESS_CHANNELS.map((ch) => {
                  const active = cashlessChannel === ch.key;
                  return (
                    <button
                      key={ch.key}
                      type="button"
                      onClick={() => setCashlessChannel(ch.key)}
                      aria-pressed={active}
                      className={`flex flex-col gap-1 rounded-xl border p-3 text-left transition-all ${
                        active
                          ? "border-[var(--lf-accent)] bg-[var(--lf-accent-soft)]"
                          : "border-[var(--lf-border)] bg-white hover:border-[var(--lf-accent)]/40"
                      }`}
                    >
                      <span className="text-sm font-semibold text-[var(--lf-ink)]">
                        {ch.label}
                      </span>
                      <span className="text-[11px] text-[var(--lf-muted)]">
                        {ch.hint}
                      </span>
                    </button>
                  );
                })}
              </div>

              {cashlessChannel === "mobile_money" ? (
                <FormGrid>
                  <Field label="Provider" required>
                    <select
                      value={mmProvider}
                      onChange={(e) => setMmProvider(e.target.value)}
                      className={fieldInputClass()}
                    >
                      {MM_PROVIDERS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Phone number" required>
                    <input
                      type="tel"
                      value={payerPhone}
                      onChange={(e) => setPayerPhone(e.target.value)}
                      placeholder="07xx xxx xxx"
                      className={fieldInputClass()}
                    />
                  </Field>
                  <Field label="Payer name" hint="Optional">
                    <input
                      value={payerName}
                      onChange={(e) => setPayerName(e.target.value)}
                      placeholder="Name on the wallet"
                      className={fieldInputClass()}
                    />
                  </Field>
                  <Field label="Transaction reference" required>
                    <input
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                      placeholder="MM confirmation / receipt ID"
                      className={fieldInputClass()}
                    />
                  </Field>
                </FormGrid>
              ) : (
                <FormGrid>
                  <Field label="Bank name" required>
                    <input
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="e.g. Stanbic, Centenary"
                      className={fieldInputClass()}
                    />
                  </Field>
                  <Field label="Account / payer name" required>
                    <input
                      value={accountName}
                      onChange={(e) => setAccountName(e.target.value)}
                      placeholder="Name on the transfer"
                      className={fieldInputClass()}
                    />
                  </Field>
                  <Field label="Transaction / deposit reference" required>
                    <input
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                      placeholder="Bank slip / transfer ref"
                      className={fieldInputClass()}
                    />
                  </Field>
                </FormGrid>
              )}
            </div>
          ) : null}

          {settlement === "installment" ? (
            <div className="space-y-3 rounded-xl border border-[var(--lf-border)] p-3">
              <p className="text-sm font-medium text-[var(--lf-ink)]">
                Installment plan
              </p>
              <FormGrid>
                <Field label="Down payment">
                  <input
                    type="number"
                    min={0}
                    max={total}
                    step="0.01"
                    value={downPayment}
                    onChange={(e) =>
                      setDownPayment(Number(e.target.value) || 0)
                    }
                    className={fieldInputClass()}
                  />
                </Field>
                <Field label="Installments" required>
                  <input
                    type="number"
                    min={1}
                    value={installments}
                    onChange={(e) =>
                      setInstallments(
                        Math.max(1, Number(e.target.value) || 1),
                      )
                    }
                    className={fieldInputClass()}
                  />
                </Field>
                <Field label="Frequency" required>
                  <select
                    value={frequency}
                    onChange={(e) =>
                      setFrequency(e.target.value as InstallmentFrequency)
                    }
                    className={fieldInputClass()}
                  >
                    <option value="weekly">Weekly</option>
                    <option value="biweekly">Biweekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </Field>
                <Field label="Start date" required>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className={fieldInputClass()}
                  />
                </Field>
              </FormGrid>
              <p className="text-xs text-[var(--lf-muted)]">
                Financed balance: UGX {balanceAfterDown.toLocaleString()}
              </p>
            </div>
          ) : null}

          {displayError ? <Alert variant="error">{displayError}</Alert> : null}
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--lf-border)] px-5 py-4">
          <button
            type="button"
            className={btnSecondaryClass}
            disabled={submitting}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className={btnPrimaryClass}
            disabled={submitting}
            onClick={() => void submit()}
          >
            {submitting ? "Processing…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
