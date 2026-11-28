"use client"

import { Button } from "@/components/ui/button"
import { MessageCircle, Calendar, Shield, Award, CheckCircle } from "lucide-react"

export function Hero() {
  const handleWhatsAppClick = () => {
    const phoneNumber = "573015777603"
    const message = encodeURIComponent("Hola! Quisiera agendar una cita para certificacion de conduccion.")
    window.open(`https://wa.me/${phoneNumber}?text=${message}`, "_blank")
  }

  return (
    <section className="relative min-h-screen flex items-center overflow-hidden">
      {/* Background image */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ 
          backgroundImage: "url('/images/hero-background.png')",
          backgroundPosition: "right center"
        }}
      />
      
      {/* Dark red gradient overlay - stronger on left for text readability */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#1a0a0a]/95 via-[#2a0f0f]/85 to-[#3a1515]/40" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#1a0a0a]/80 via-transparent to-[#1a0a0a]/30" />

      <div className="relative z-10 container mx-auto px-4 py-20">
        <div className="max-w-7xl mx-auto">
          {/* Logo and badges row */}
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8 mb-12">
            <img
              src="/images/certificar-20norte-20logo.png"
              alt="Certificar Norte"
              className="h-20 md:h-28 w-auto brightness-0 invert"
            />
            
            {/* Trust badges */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-sm rounded-full border border-white/20">
                <Shield className="w-4 h-4 text-white" />
                <span className="text-sm font-medium text-white">Acreditados ONAC</span>
              </div>
              <div className="flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-sm rounded-full border border-white/20">
                <Award className="w-4 h-4 text-white" />
                <span className="text-sm font-medium text-white">Normas ISO 17024</span>
              </div>
              <div className="flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-sm rounded-full border border-white/20">
                <CheckCircle className="w-4 h-4 text-white" />
                <span className="text-sm font-medium text-white">RUNT Autorizado</span>
              </div>
            </div>
          </div>

          {/* Main content - Centered */}
          <div className="max-w-3xl mx-auto space-y-8">
            <div className="space-y-1 text-center">
              <p className="text-primary font-semibold tracking-wide uppercase text-base md:text-lg" style={{ fontFamily: '"Montserrat", sans-serif' }}>
                Centro de Reconocimiento de Conductores
              </p>
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-white leading-tight text-balance">
                Centro de Certificacion para Conductores en{" "}
                <span className="text-primary">Barranquilla</span>
              </h1>
              <p className="text-lg md:text-xl text-white/80 leading-relaxed text-pretty max-w-2xl mx-auto">
                Acreditados bajo normas internacionales para evaluacion medica y certificacion. 
                Tu certificado listo en menos de 30 minutos.
              </p>
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
              <Button 
                size="lg" 
                onClick={handleWhatsAppClick}
                className="w-full sm:w-auto gap-2 text-lg px-8 py-6 rounded-2xl shadow-lg hover:shadow-xl transition-all bg-primary hover:bg-primary/90"
              >
                <Calendar className="w-5 h-5" />
                Agendar Cita
              </Button>
              <Button 
                size="lg" 
                variant="outline"
                onClick={handleWhatsAppClick}
                className="w-full sm:w-auto gap-2 text-lg px-8 py-6 rounded-2xl border-2 border-white/30 text-white bg-white/10 backdrop-blur-sm hover:bg-white hover:text-foreground transition-all"
              >
                <MessageCircle className="w-5 h-5" />
                Hablar por WhatsApp
              </Button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 pt-8 max-w-4xl mx-auto">
              {[
                { value: "+10,000", label: "Certificaciones" },
                { value: "30 min", label: "Tiempo promedio" },
                { value: "100%", label: "Legal y seguro" },
                { value: "5★", label: "Calificacion" },
              ].map((stat, index) => (
                <div key={index} className="text-center p-4 border-l-2 border-primary/50">
                  <p className="text-2xl md:text-3xl font-bold text-white">{stat.value}</p>
                  <p className="text-sm text-white/60 mt-1">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom fade */}
      <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-background to-transparent" />
    </section>
  )
}
