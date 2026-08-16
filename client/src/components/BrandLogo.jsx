import logo from "../assets/devlens-logo.png";
import mark from "../assets/devlens-mark.png";

export default function BrandLogo({ className = "h-9 w-auto" }) {
  return <img src={logo} alt="DevLens — AI Code Insights" className={className} />;
}

export function BrandMark({ className = "h-8 w-8" }) {
  return <img src={mark} alt="" aria-hidden="true" className={`${className} object-contain`} />;
}
