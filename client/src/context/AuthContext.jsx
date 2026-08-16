import { useEffect, useState } from "react";
import api from "../services/api";
import { AuthContextValue } from "./authContextValue";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const saveSession = (data) => {
    localStorage.setItem("devlens_token", data.token);
    setUser(data.user);
  };

  const login = async (credentials) => {
    const response = await api.post("/auth/login", credentials);
    saveSession(response.data);
    return response.data;
  };

  const register = async (details) => {
    const response = await api.post("/auth/register", details);
    saveSession(response.data);
    return response.data;
  };

  const logout = () => {
    localStorage.removeItem("devlens_token");
    setUser(null);
  };

  useEffect(() => {
    const loadUser = async () => {
      if (!localStorage.getItem("devlens_token")) {
        setLoading(false);
        return;
      }
      try {
        const response = await api.get("/auth/profile");
        setUser(response.data.user);
      } catch {
        localStorage.removeItem("devlens_token");
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    const handleUnauthorized = () => setUser(null);

    loadUser();
    window.addEventListener("devlens:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("devlens:unauthorized", handleUnauthorized);
  }, []);

  return (
    <AuthContextValue.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContextValue.Provider>
  );
}
