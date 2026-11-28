"use client"

import { Button } from "@/components/ui/button"
import { MessageCircle, Calendar, Phone } from "lucide-react"

export function CTASection() {
  const handleWhatsAppClick = () => {
    const phoneNumber = "573015777603"
    const message = encodeURIComponent("Hola! Quisiera agendar una cita para certificacion de conduccion.")
    window.open(`https://wa.me/${phoneNumber}?text=${message}`, "_blank")
  }

  return (
    <section className="py-24 bg-gradient-to-br from-primary via-primary to-accent relative overflow-hidden">
      {/* Background pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff10_1px,transparent_1px),linear-gradient(to_bottom,#ffffff10_1px,transparent_1px)] bg-[size:32px_32px]" />
      
      {/* Gradient orbs */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full blur-3xl" />
      <div className="absolute bottom-0 left-0 w-72 h-72 bg-white/10 rounded-full blur-3xl" />

      <div className="container mx-auto px-4 relative z-10">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold text-primary-foreground mb-6 text-balance">
            Agenda tu Certificacion Hoy Mismo
          </h2>
          <p className="text-xl text-primary-foreground/90 mb-10 max-w-2xl mx-auto leading-relaxed">
            No esperes mas. Obten tu certificado medico de manera rapida, segura y con los mejores profesionales de Barranquilla.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button
              size="lg"
              variant="secondary"
              onClick={handleWhatsAppClick}
              className="w-full sm:w-auto gap-2 text-lg px-8 py-6 rounded-2xl bg-card text-primary hover:bg-card/90 shadow-xl hover:shadow-2xl transition-all"
            >
              <MessageCircle className="w-6 h-6" />
              WhatsApp
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={handleWhatsAppClick}
              className="w-full sm:w-auto gap-2 text-lg px-8 py-6 rounded-2xl border-2 border-primary-foreground text-primary-foreground bg-transparent hover:bg-primary-foreground hover:text-primary transition-all"
            >
              <Calendar className="w-6 h-6" />
              Agendar Cita
            </Button>
          </div>

          <div className="mt-10 flex items-center justify-center gap-2 text-primary-foreground/80">
            <Phone className="w-5 h-5" />
            <span className="text-lg">Tambien puedes llamarnos al: <strong className="text-primary-foreground">301 577 7603</strong></span>
          </div>
        </div>
      </div>
    </section>
  )
}
