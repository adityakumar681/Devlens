import { useState } from "react";
import { FiArrowRight } from "react-icons/fi";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import Button from "../components/Button";
import Input from "../components/Input";
import { useAuthValue as useAuth } from "../context/authContextValue";
import { getErrorMessage } from "../services/api";
import { AuthLayout } from "./Login";

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.password) {
      toast.error("Complete all fields");
      return;
    }
    if (form.password.length < 6) {
      toast.error("Password must contain at least 6 characters");
      return;
    }

    setLoading(true);
    try {
      await register(form);
      toast.success("Your DevLens account is ready");
      navigate("/dashboard");
    } catch (error) {
      toast.error(getErrorMessage(error, "Registration failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Create workspace"
      title="Create your account"
      subtitle="Start understanding your projects more quickly."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Full name"
          autoComplete="name"
          placeholder="Alex Developer"
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
        />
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
          autoComplete="new-password"
          placeholder="At least 6 characters"
          value={form.password}
          onChange={(event) => setForm({ ...form, password: event.target.value })}
        />
        <Button type="submit" loading={loading} className="mt-1 w-full">
          Create account <FiArrowRight />
        </Button>
      </form>
      <p className="mt-5 border-t border-stone-100 pt-5 text-center text-xs text-slate-500">
        Already have an account?{" "}
        <Link to="/login" className="font-semibold text-orange-700 hover:text-orange-800">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}
