import { Hero } from "@/components/hero"
import { Clients } from "@/components/clients"
import { Services } from "@/components/services"
import { Process } from "@/components/process"
import { WhyChooseUs } from "@/components/why-choose-us"
import { Packages } from "@/components/packages"
import { Contact } from "@/components/contact"
import { CTASection } from "@/components/cta-section"
import { Footer } from "@/components/footer"
import { WhatsAppButton } from "@/components/whatsapp-button"
import "./site.css"

export default function Home() {
  return (
    <main className="public-home min-h-screen">
      <Hero />
      <Clients />
      <Services />
      <Process />
      <WhyChooseUs />
      <Packages />
      <Contact />
      <CTASection />
      <Footer />
      <WhatsAppButton />
    </main>
  )
}
