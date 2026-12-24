import axios from 'axios'

export const TOKEN_KEY = 'nexats_token'
const CSRF_COOKIE_NAME = 'nexats_csrf'

const readCookie = (name) => {
  try {
    const match = document.cookie
      .split('; ')
      .find((row) => row.startsWith(`${name}=`))
    return match ? decodeURIComponent(match.split('=')[1]) : ''
  } catch {
    return ''
  }
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  withCredentials: true, // Sends secure HTTP-only JWT cookie automatically
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use(
  (config) => {
    const method = (config.method || 'get').toUpperCase()
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      const csrfToken = readCookie(CSRF_COOKIE_NAME)
      if (csrfToken) {
        config.headers['X-CSRF-Token'] = csrfToken
      }
    }

    // Fallback Bearer header for environments where third-party cookies are restricted
    try {
      const token = localStorage.getItem(TOKEN_KEY)
      if (token && !config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${token}`
      }
    } catch {
      // Ignore storage access errors in restricted environments
    }
    return config
  },
  (error) => Promise.reject(error),
)

api.interceptors.response.use(
  (response) => response,
  (error) => {
    error.normalizedMessage =
      error.response?.data?.message ||
      error.message ||
      'An unexpected error occurred'
    return Promise.reject(error)
  },
)

export default api
