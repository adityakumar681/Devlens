import { useState } from "react";
import api from "../services/api";
import { RepositoryContextValue } from "./repositoryContextValue";

export function RepositoryProvider({ children }) {
  const [repositories, setRepositories] = useState([]);
  const [selectedRepository, setSelectedRepository] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchRepositories = async () => {
    setLoading(true);
    try {
      const response = await api.get("/repositories");
      setRepositories(response.data.repositories);
      return response.data.repositories;
    } finally {
      setLoading(false);
    }
  };

  const fetchRepository = async (id, options = {}) => {
    const silent = options.silent || false;
    if (!silent) setLoading(true);
    try {
      const response = await api.get(`/repositories/${id}`);
      setSelectedRepository(response.data.repository);
      return response.data.repository;
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const deleteRepository = async (id) => {
    await api.delete(`/repositories/${id}`);
    setRepositories((current) => current.filter((repository) => repository._id !== id));
    if (selectedRepository?._id === id) setSelectedRepository(null);
  };

  return (
    <RepositoryContextValue.Provider value={{
      repositories, selectedRepository, loading, fetchRepositories, fetchRepository, deleteRepository
    }}>
      {children}
    </RepositoryContextValue.Provider>
  );
}
