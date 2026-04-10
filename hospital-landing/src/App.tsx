import { useState, useEffect } from 'react'
import Hero from './components/Hero'
import Services from './components/Services'
import About from './components/About'
import Doctors from './components/Doctors'
import Testimonials from './components/Testimonials'
import Contact from './components/Contact'
import Footer from './components/Footer'
import Navbar from './components/Navbar'

function App() {
  const [isScrolled, setIsScrolled] = useState(false)

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50)
    }
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  return (
    <div className="min-h-screen bg-background">
      <Navbar isScrolled={isScrolled} />
      <Hero />
      <Services />
      <About />
      <Doctors />
      <Testimonials />
      <Contact />
      <Footer />
    </div>
  )
}

export default App
