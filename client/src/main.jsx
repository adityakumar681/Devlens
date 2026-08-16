import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { FiAlertCircle, FiCheck } from "react-icons/fi";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import { RepositoryProvider } from "./context/RepositoryContext";
import "./index.css";

const toastIcon = ({ type }) => (
  <span className={`toast-icon ${type === "error" ? "toast-icon-error" : "toast-icon-success"}`}>
    {type === "error" ? <FiAlertCircle /> : <FiCheck />}
  </span>
);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <RepositoryProvider>
          <App />
          <ToastContainer
            position="bottom-right"
            autoClose={2200}
            hideProgressBar
            newestOnTop
            closeOnClick
            pauseOnHover={false}
            closeButton={false}
            icon={toastIcon}
            limit={3}
            theme="light"
          />
        </RepositoryProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
