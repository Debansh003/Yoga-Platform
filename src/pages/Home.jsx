
import Navbar from '../components/landing/Navbar'
import Hero from '../components/landing/Hero'
import Features from '../components/landing/Features'
import YogaClasses from '../components/landing/YogaClasses'
import Membership from '../components/landing/Membership'
import Instructors from '../components/landing/Instructors'
import AboutUs from '../components/landing/AboutUs'
import Testimonials from '../components/landing/Testimonials'
import Contact from '../components/landing/Contact'
import Footer from '../components/landing/Footer'

function Home() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F8F7F2] text-[#292D2A]">

      <Navbar />

      <main>
        <Hero />
        <Features />
        <YogaClasses />
        <Membership />
        <Instructors />
        <AboutUs />
        <Testimonials />
        <Contact />
      </main>

      <Footer />

    </div>
  )
}

export default Home
