import { Toaster } from 'react-hot-toast'
import { RouterProvider } from 'react-router-dom'
import { router } from './app/router'
import AuthProvider from './context/AuthContext'
import CheckoutProvider from './context/CheckoutContext'
import ThemeProvider from './context/ThemeContext'

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <CheckoutProvider>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 3500,
              className:
                '!bg-white !text-slate-900 dark:!bg-slate-800 dark:!text-slate-100 dark:!border dark:!border-slate-700',
            }}
          />
          <RouterProvider router={router} />
        </CheckoutProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
