import LoadingSpinner from "./LoadingSpinner";

export default function Button({ children, variant = "primary", loading = false, loadingLabel = "Working…", className = "", ...props }) {
  const styles = {
    primary: "border border-orange-600 bg-orange-600 text-white hover:border-orange-700 hover:bg-orange-700",
    secondary: "border border-stone-200 bg-white text-slate-700 hover:border-stone-300 hover:bg-stone-50",
    accent: "border border-orange-200 bg-white text-orange-700 hover:border-orange-300 hover:bg-orange-50",
    danger: "border border-red-600 bg-red-600 text-white hover:border-red-700 hover:bg-red-700",
    ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
  };

  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition duration-200 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-65 disabled:active:scale-100 ${styles[variant]} ${className}`}
      disabled={loading || props.disabled}
      aria-busy={loading}
      {...props}
    >
      {loading ? (
        <>
          <LoadingSpinner size="small" light={variant === "primary" || variant === "danger"} />
          <span>{loadingLabel}</span>
        </>
      ) : children}
    </button>
  );
}
