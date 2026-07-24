"use client";

import React, { createContext, useContext } from "react";

const AuthContext = createContext({
  user: null,
  profile: null,
});

export function AuthProvider({ user, profile, children }) {
  return (
    <AuthContext.Provider value={{ user, profile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
