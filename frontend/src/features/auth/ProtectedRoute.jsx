import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'

const getDashboardForRole = (role) => {
  if (role === 'admin') return '/admin'
  if (role === 'employee') return '/employee'
  return '/dashboard'
}

function ProtectedRoute({ children, allowedRoles, requiredPermission }) {
  const { user, loading, isAuthenticated, hasPermission } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
          <span>Checking session...</span>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // Strictly check role and redirect unauthorized users to their own dashboard
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const target = getDashboardForRole(user.role)
    return <Navigate to={target} replace />
  }

  // Optional granular permission check (admin always allowed; employee requires permission)
  if (requiredPermission && !hasPermission(requiredPermission)) {
    const target = getDashboardForRole(user.role)
    return <Navigate to={target} replace />
  }

  return children
}

export default ProtectedRoute
