import React from 'react';
import { AlertCircle, Inbox, RefreshCw, X } from 'lucide-react';

/**
 * LoadingState - Centered Clinical Spinner Card (Tailwind v4)
 */
export const LoadingState = ({ message = 'Loading clinical data...', className = '' }) => (
  <div
    className={`bg-white/88 backdrop-blur-xl border border-white rounded-[28px] p-8 flex flex-col items-center justify-center text-center gap-3 shadow-[0_14px_34px_-22px_rgba(15,23,42,0.16)] ${className}`}
    role="status"
    aria-label={message}
  >
    <div className="w-6 h-6 border-2 border-slate-200 border-t-emerald-600 rounded-full animate-spin" />
    <p className="text-sm text-slate-500">{message}</p>
  </div>
);

/**
 * LoadingSkeleton - Tailwind v4 Animated Placeholder
 */
export const LoadingSkeleton = ({ rows = 3, count, height = 'h-4', className = '' }) => {
  const n = count ?? rows;
  return (
    <div className={`space-y-3 animate-pulse ${className}`} role="status" aria-label="Loading">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className={`bg-slate-200/80 rounded-lg ${height}`} />
      ))}
    </div>
  );
};

/**
 * EmptyState - Clean No-Data Placeholder (Tailwind v4)
 */
export const EmptyState = ({
  icon = null,
  title = 'No data available',
  description = '',
  message = '',
  action = null,
  actionLabel = null,
  onAction = null,
  className = '',
}) => {
  const body = description || message;
  return (
    <div
      className={`rounded-[28px] border border-dashed border-slate-200/90 bg-white/80 backdrop-blur-md py-10 px-6 text-center ${className}`}
    >
      <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
        {icon || <Inbox className="w-5 h-5" />}
      </div>
      <h3 className="font-display text-sm font-semibold text-slate-900">{title}</h3>
      {body && <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">{body}</p>}
      {(action || (actionLabel && onAction)) && (
        <div className="mt-4">
          {action || (
            <button
              type="button"
              onClick={onAction}
              className="px-5 py-2.5 rounded-full bg-[#0B0E14] hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

/**
 * ErrorState - Clinical Error Recovery Box (Tailwind v4)
 */
export const ErrorState = ({
  title = 'Unable to load clinical data',
  message = 'A network or server error occurred.',
  onRetry = null,
  className = '',
}) => (
  <div
    className={`rounded-xl border border-red-200 bg-red-50 p-5 flex items-center justify-between gap-4 ${className}`}
    role="alert"
  >
    <div className="flex items-center gap-3 min-w-0 text-left">
      <AlertCircle className="w-5 h-5 text-red-700 shrink-0" />
      <div className="min-w-0">
        {title && <h3 className="font-display text-sm font-bold text-red-900">{title}</h3>}
        <p className="text-xs font-medium text-red-800">{message}</p>
      </div>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-100/50 cursor-pointer shrink-0"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span>Retry</span>
      </button>
    )}
  </div>
);

/**
 * ConfirmModal - Clean Clinical Confirmation Dialog (Tailwind v4)
 */
export const ConfirmModal = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'critical',
  loading = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-base font-bold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">{description}</p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-60 ${
              tone === 'critical' ? 'bg-red-600 hover:bg-red-700' : 'bg-teal-700 hover:bg-teal-800'
            }`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export default { LoadingState, LoadingSkeleton, EmptyState, ErrorState, ConfirmModal };
