import { createContext, useContext } from "react";

export const RepositoryContextValue = createContext(null);

export const useRepositoryValue = () => useContext(RepositoryContextValue);

