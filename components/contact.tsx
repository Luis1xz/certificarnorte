"use client"

import { MapPin, Phone, Clock, Navigation } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

const contactInfo = [
  {
    icon: MapPin,
    title: "Direccion",
    content: "Cra. 38 #74 - 314, Barrio Las Mercedes",
    subtitle: "Barranquilla, Atlantico",
  },
  {
    icon: Phone,
    title: "Telefono / WhatsApp",
    content: "301 577 7603",
    subtitle: "Llamadas y mensajes",
  },
  {
    icon: Clock,
    title: "Horarios",
    content: "Lunes a Sabado",
    subtitle: "Desde las 7:00 AM",
  },
]

export function Contact() {
  const handleDirections = () => {
    window.open("https://www.google.com/maps/dir/?api=1&destination=10.9950,-74.8000", "_blank")
  }

  return (
    <section id="contacto" className="py-24 bg-background">
      <div className="container mx-auto px-4">
        <div className="text-center mb-16">
          <p className="text-primary font-semibold tracking-wide uppercase text-sm mb-2">
            Visitanos
          </p>
          <h2 className="text-4xl md:text-5xl font-bold text-foreground mb-4 text-balance">
            Nuestra Ubicacion
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto text-pretty">
            Estamos ubicados estrategicamente en Barranquilla para tu comodidad
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-8 max-w-6xl mx-auto">
          {/* Contact Info Cards */}
          <div className="space-y-4">
            {contactInfo.map((info, index) => {
              const Icon = info.icon
              return (
                <Card key={index} className="border-2 hover:border-primary/50 transition-all duration-300 rounded-2xl">
                  <CardContent className="p-6 flex items-center gap-4">
                    <div className="w-14 h-14 bg-primary/10 rounded-xl flex items-center justify-center flex-shrink-0">
                      <Icon className="w-7 h-7 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground font-medium">{info.title}</p>
                      <p className="text-xl font-bold text-foreground">{info.content}</p>
                      <p className="text-sm text-muted-foreground">{info.subtitle}</p>
                    </div>
                  </CardContent>
                </Card>
              )
            })}

            <Button
              onClick={handleDirections}
              size="lg"
              className="w-full gap-2 rounded-xl py-6 text-lg mt-4"
            >
              <Navigation className="w-5 h-5" />
              Como Llegar
            </Button>
          </div>

          {/* Google Maps */}
          <div className="h-[400px] lg:h-full min-h-[400px] rounded-2xl overflow-hidden shadow-lg border-2">
            <iframe
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3916.5156888888888!2d-74.8000000!3d10.9950000!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMTDCsDU5JzQyLjAiTiA3NMKwNDgnMDAuMCJX!5e0!3m2!1ses!2sco!4v1234567890"
              width="100%"
              height="100%"
              style={{ border: 0 }}
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              title="Ubicacion Certificar Norte"
            />
          </div>
        </div>
      </div>
    </section>
  )
}
