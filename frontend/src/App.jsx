import { Toaster } from 'react-hot-toast'
import { RouterProvider } from 'react-router-dom'
import { router } from './app/router'
import AuthProvider from './context/AuthContext'
import CheckoutProvider from './context/CheckoutContext'

function App() {
  return (
    <AuthProvider>
      <CheckoutProvider>
        <Toaster position="top-right" toastOptions={{ duration: 3500 }} />
        <RouterProvider router={router} />
      </CheckoutProvider>
    </AuthProvider>
  )
}

export default App
