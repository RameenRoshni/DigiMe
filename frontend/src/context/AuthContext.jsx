
import { createContext, useContext, useState } from 'react';
import { mockAuth } from '../services/mockAuth';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  const login = async (identifier, password) => {
    const result = await mockAuth.login(identifier, password);
    setUser(result.user);
    return result;
  };

  const register = async (name, email, phone, password, role) => {
    return await mockAuth.register(name, email, phone, password, role);
  };

  const logout = () => {
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
