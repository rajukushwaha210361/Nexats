import { Outlet } from 'react-router-dom'
import CookieConsentBanner from '../components/CookieConsentBanner'
import FloatingWhatsAppButton from '../components/FloatingWhatsAppButton'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import CheckoutModal from '../features/commerce/CheckoutModal'

function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <Outlet />
      </main>
      <Footer />
      <CheckoutModal />
      <FloatingWhatsAppButton />
      <CookieConsentBanner />
    </div>
  )
}

export default MainLayout
