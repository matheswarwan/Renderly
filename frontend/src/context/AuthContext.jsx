import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { getUser, login as apiLogin, register as apiRegister } from '../lib/api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  // On mount, try to restore session from localStorage
  useEffect(() => {
    const token = localStorage.getItem('renderly_token')
    if (!token) {
      setLoading(false)
      return
    }
    getUser()
      .then(setUser)
      .catch(() => {
        localStorage.removeItem('renderly_token')
        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async ({ email, password }) => {
    const { token, user } = await apiLogin({ email, password })
    localStorage.setItem('renderly_token', token)
    setUser(user)
  }, [])

  const register = useCallback(async ({ email, password }) => {
    const { token, user } = await apiRegister({ email, password })
    localStorage.setItem('renderly_token', token)
    setUser(user)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('renderly_token')
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
