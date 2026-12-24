import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, LoaderCircle, X, type LucideIcon } from "lucide-react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  isLoading?: boolean;
}

export function Button({
  variant = "primary",
  isLoading = false,
  className = "",
  children,
  disabled,
  type = "button",
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      "bg-violet-600 text-white shadow-sm shadow-violet-950/30 hover:bg-violet-500 focus-visible:outline-violet-400",
    secondary:
      "border border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-600 hover:bg-zinc-800 focus-visible:outline-zinc-400",
    ghost: "text-zinc-400 hover:bg-zinc-800/80 hover:text-zinc-100 focus-visible:outline-zinc-400",
    danger:
      "border border-red-900/80 bg-red-950/40 text-red-300 hover:bg-red-950/70 focus-visible:outline-red-400",
  };

  return (
    <button
      type={type}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

export function Alert({
  variant = "info",
  children,
  onRetry,
  retryLabel = "Try again",
  onDismiss,
}: {
  variant?: "error" | "info" | "success";
  children: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  onDismiss?: () => void;
}) {
  const styles = {
    error: "border-red-900/70 bg-red-950/30 text-red-200",
    info: "border-violet-900/70 bg-violet-950/20 text-violet-200",
    success: "border-emerald-900/70 bg-emerald-950/20 text-emerald-200",
  };
  const Icon = variant === "error" ? CircleAlert : variant === "success" ? CircleCheck : Info;

  return (
    <div
      className={`flex items-start gap-3 rounded-2xl border p-4 text-sm leading-6 ${styles[variant]}`}
      role={variant === "error" ? "alert" : "status"}
    >
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
      {onRetry ? (
        <Button variant="secondary" className="min-h-8 px-3 py-1 text-xs" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
      {onDismiss ? (
        <button
          type="button"
          className="rounded-lg p-1 text-current opacity-70 hover:opacity-100 focus-visible:outline focus-visible:outline-2"
          onClick={onDismiss}
          aria-label="Dismiss message"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-zinc-800 bg-zinc-950/30 px-6 py-14 text-center">
      <div className="mb-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-3 text-violet-400">
        <Icon className="size-6" aria-hidden="true" />
      </div>
      <h2 className="text-lg font-semibold text-zinc-100">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-6 text-ink-subtle">{description}</p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

export function LoadingState({ label }: { label: string }) {
  return (
    <div
      className="flex items-center justify-center gap-3 py-16 text-sm text-ink-subtle"
      role="status"
    >
      <LoaderCircle className="size-5 animate-spin text-violet-400" aria-hidden="true" />
      {label}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  isLoading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="w-[calc(100%-2rem)] max-w-md rounded-3xl border border-zinc-800 bg-[#18181b] p-6 text-zinc-100 shadow-2xl backdrop:bg-black/70"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <h2 id={titleId} className="text-xl font-semibold">
        {title}
      </h2>
      <p className="mt-3 text-sm leading-6 text-zinc-400">{description}</p>
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={isLoading}>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm} isLoading={isLoading}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
