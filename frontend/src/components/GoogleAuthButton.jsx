import { useEffect, useRef } from 'react'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'

const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim()

const getRoleDashboard = (role) => {
  if (role === 'admin') return '/admin'
  if (role === 'employee') return '/employee'
  return '/'
}

function GoogleAuthButton({ label = 'Continue with Google' }) {
  const { googleLogin } = useAuth()
  const navigate = useNavigate()
  const buttonContainerRef = useRef(null)

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !buttonContainerRef.current) return undefined

    let cancelled = false
    const initGoogle = () => {
      if (cancelled || !window.google?.accounts?.id || !buttonContainerRef.current) return
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response) => {
          if (!response?.credential) return
          try {
            const data = await googleLogin(response.credential)
            toast.success(`Welcome, ${data.user.name}!`)
            navigate(getRoleDashboard(data.user.role), { replace: true })
          } catch (err) {
            toast.error(err.normalizedMessage || 'Google sign-in failed.')
          }
        },
      })
      buttonContainerRef.current.innerHTML = ''
      window.google.accounts.id.renderButton(buttonContainerRef.current, {
        theme: 'outline',
        size: 'large',
        width: '100%',
        text: 'continue_with',
      })
    }

    if (window.google?.accounts?.id) {
      initGoogle()
      return () => {
        cancelled = true
      }
    }

    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.onload = initGoogle
    document.head.appendChild(script)

    return () => {
      cancelled = true
    }
  }, [googleLogin, navigate])

  if (!GOOGLE_CLIENT_ID) {
    return (
      <button
        type="button"
        onClick={() =>
          toast('Configure VITE_GOOGLE_CLIENT_ID in frontend/.env to enable Google Sign-In.')
        }
        className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.08.72-2.46 1.15-4.23 1.15-3.26 0-6.02-2.2-7-5.16H.99v3.14C3.01 21.14 7.21 24 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5 13.98c-.25-.72-.39-1.49-.39-2.28s.14-1.56.39-2.28V6.28H.99C.36 7.53 0 8.95 0 10.7s.36 3.17.99 4.42L5 13.98z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.01 2.86.99 7.28L5 10.42c.98-2.96 3.74-5.67 7-5.67z"
          />
        </svg>
        <span>{label}</span>
      </button>
    )
  }

  return <div ref={buttonContainerRef} className="flex w-full justify-center" />
}

export default GoogleAuthButton
