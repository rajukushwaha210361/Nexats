import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'

function ScrollToTop({ renderOutlet = false }) {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) {
      const targetId = hash.replace(/^#/, '')
      const targetEl =
        document.getElementById(targetId) ||
        (() => {
          try {
            return document.querySelector(hash)
          } catch {
            return null
          }
        })()
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth' })
        return
      }
    }

    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })

    // Also reset inner scrollable dashboard containers (Admin, Employee, Student panels)
    document
      .querySelectorAll('main, [data-scroll-container="main"]')
      .forEach((container) => {
        if (typeof container.scrollTop === 'number') {
          container.scrollTop = 0
        }
        if (container.parentElement && container.parentElement.scrollTop > 0) {
          container.parentElement.scrollTop = 0
        }
      })
  }, [pathname, hash])

  return renderOutlet ? <Outlet /> : null
}

export default ScrollToTop
