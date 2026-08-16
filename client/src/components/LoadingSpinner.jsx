export default function LoadingSpinner({ size = "normal", light = false }) {
  const dimensions = size === "small" ? "h-4 w-4 border-2" : "h-8 w-8 border-[3px]";
  return <span className={`${dimensions} inline-block animate-spin rounded-full border-current border-r-transparent ${light ? "text-white" : "text-orange-600"}`} aria-label="Loading" />;
}

