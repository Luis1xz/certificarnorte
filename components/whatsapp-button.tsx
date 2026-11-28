"use client"

import { MessageCircle } from "lucide-react"

export function WhatsAppButton() {
  const phoneNumber = "573015777603"
  const message = encodeURIComponent("Hola, me gustaría agendar una cita para evaluación médica.")

  return (
    <a
      href={`https://wa.me/${phoneNumber}?text=${message}`}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-6 right-6 z-50 bg-primary hover:bg-accent text-primary-foreground rounded-full p-4 shadow-2xl hover:scale-110 transition-transform duration-300 animate-bounce"
      aria-label="Contactar por WhatsApp"
    >
      <MessageCircle className="w-8 h-8" />
    </a>
  )
}
