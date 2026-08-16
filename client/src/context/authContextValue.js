import { createContext, useContext } from "react";

export const AuthContextValue = createContext(null);

export const useAuthValue = () => useContext(AuthContextValue);

