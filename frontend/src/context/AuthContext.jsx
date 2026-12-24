import { useCallback, useEffect, useMemo, useState } from 'react'
import api, { TOKEN_KEY } from '../services/api'
import { ENDPOINTS } from '../services/endpoints'
import { AuthContext } from './useAuth'

const readStoredToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

const writeStoredToken = (token) => {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token)
    } else {
      localStorage.removeItem(TOKEN_KEY)
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => readStoredToken())
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(readStoredToken()))

  const clearSession = useCallback(() => {
    writeStoredToken(null)
    setToken(null)
    setUser(null)
  }, [])

  const refreshUser = useCallback(async () => {
    const activeToken = readStoredToken()
    if (!activeToken) {
      clearSession()
      setLoading(false)
      return null
    }

    try {
      const { data } = await api.get(ENDPOINTS.auth.me)
      setUser(data.user)
      setToken(activeToken)
      return data.user
    } catch {
      clearSession()
      return null
    } finally {
      setLoading(false)
    }
  }, [clearSession])

  useEffect(() => {
    const activeToken = readStoredToken()
    if (!activeToken) {
      return undefined
    }

    let cancelled = false
    api
      .get(ENDPOINTS.auth.me)
      .then(({ data }) => {
        if (!cancelled) {
          setUser(data.user)
          setToken(activeToken)
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearSession()
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [clearSession])

  const login = useCallback(async ({ email, password, captchaToken, captchaAnswer }) => {
    const { data } = await api.post(ENDPOINTS.auth.login, {
      email,
      password,
      captchaToken,
      captchaAnswer,
    })
    writeStoredToken(data.token)
    setToken(data.token)
    setUser(data.user)
    return data
  }, [])

  const register = useCallback(async ({ name, email, password, captchaToken, captchaAnswer }) => {
    const { data } = await api.post(ENDPOINTS.auth.register, {
      name,
      email,
      password,
      captchaToken,
      captchaAnswer,
    })
    return data
  }, [])

  const googleLogin = useCallback(async (idToken) => {
    const { data } = await api.post(ENDPOINTS.auth.google, { idToken })
    writeStoredToken(data.token)
    setToken(data.token)
    setUser(data.user)
    return data
  }, [])

  const logout = useCallback(() => {
    api.post(ENDPOINTS.auth.logout).catch(() => {})
    clearSession()
  }, [clearSession])

  const value = useMemo(() => {
    const role = user?.role || ''
    const permissions = Array.isArray(user?.permissions) ? user.permissions : []
    const isAdmin = role === 'admin'
    const isEmployee = role === 'employee'
    const isStudent = role === 'student'
    const hasPermission = (permissionName) =>
      isAdmin || (isEmployee && permissions.includes(permissionName))

    return {
      user,
      token,
      loading,
      permissions,
      isAuthenticated: Boolean(user && token),
      isAdmin,
      isEmployee,
      isStudent,
      isClient: isStudent,
      isMentor: hasPermission('review_tasks'),
      canReview: hasPermission('review_tasks'),
      hasPermission,
      login,
      register,
      googleLogin,
      logout,
      refreshUser,
    }
  }, [user, token, loading, login, register, googleLogin, logout, refreshUser])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthProvider
