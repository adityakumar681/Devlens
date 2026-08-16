import { useState } from "react";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import Button from "../components/Button";
import BrandLogo from "../components/BrandLogo";
import Input from "../components/Input";
import { useAuthValue as useAuth } from "../context/authContextValue";
import { getErrorMessage } from "../services/api";

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.email.trim() || !form.password) {
      toast.error("Enter your email and password");
      return;
    }

    setLoading(true);
    try {
      await login(form);
      toast.success("Welcome back to DevLens");
      navigate("/dashboard");
    } catch (error) {
      toast.error(getErrorMessage(error, "Login failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Workspace access"
      title="Welcome back"
      subtitle="Log in to continue exploring your codebases."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={form.email}
          onChange={(event) => setForm({ ...form, email: event.target.value })}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="Your password"
          value={form.password}
          onChange={(event) => setForm({ ...form, password: event.target.value })}
        />
        <Button type="submit" loading={loading} className="mt-1 w-full">
          Log in <FiArrowRight />
        </Button>
      </form>
      <p className="mt-5 border-t border-stone-100 pt-5 text-center text-xs text-slate-500">
        New to DevLens?{" "}
        <Link to="/register" className="font-semibold text-orange-700 hover:text-orange-800">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}

export function AuthLayout({ eyebrow, title, subtitle, children }) {
  return (
    <div className="flex min-h-screen flex-col bg-stone-50">
      <header className="border-b border-stone-200 bg-white">
        <div className="page-shell flex h-[60px] items-center justify-between">
          <Link to="/" aria-label="DevLens home" className="flex items-center">
            <BrandLogo className="h-9 w-auto" />
          </Link>
          <Link to="/" className="flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-slate-900">
            <FiArrowLeft size={13} /> Back to home
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:py-14">
        <div className="w-full max-w-[400px]">
          <div className="rounded-xl border border-stone-200 bg-white p-6 sm:p-7">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-orange-600">{eyebrow}</p>
            <h1 className="mt-3 text-[22px] font-semibold tracking-[-0.025em] text-slate-950">{title}</h1>
            <p className="mb-6 mt-2 text-sm leading-6 text-slate-500">{subtitle}</p>
            {children}
          </div>
          <p className="mt-5 text-center text-[11px] text-slate-400">Secure access to your DevLens workspace.</p>
        </div>
      </main>
    </div>
  );
}
