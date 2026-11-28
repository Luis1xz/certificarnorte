"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Brain,
  FileText,
  Briefcase,
  Bone,
  Mountain,
  TestTube,
  GraduationCap,
  Clock,
  ArrowRight,
  MessageCircle,
} from "lucide-react"

const services = [
  {
    icon: FileText,
    title: "Certificacion para Licencia de Conduccion",
    description: "Evaluacion medica obligatoria exigida por el RUNT para obtener, renovar o recategorizar tu licencia.",
    includes: ["Examen visual", "Examen auditivo", "Evaluacion psicomotriz", "Revision medica general"],
    time: "30 min",
    whatsappMessage: "Hola! Necesito informacion sobre el *Examen para Licencia de Conduccion*",
  },
  {
    icon: Brain,
    title: "Prueba Psicosensometrica",
    description: "Evaluacion integral de capacidades psicologicas, sensoriales y coordinacion motriz.",
    includes: ["Coordinacion motriz", "Tiempo de reaccion", "Atencion y concentracion", "Valoracion osteomuscular"],
    time: "25 min",
    whatsappMessage: "Hola! Quisiera informacion sobre la *Prueba Psicosensometrica*",
  },
  {
    icon: Briefcase,
    title: "Examen Ocupacional",
    description: "Valoracion medica para evaluar la aptitud laboral del trabajador segun su cargo.",
    includes: ["Ingreso", "Periodico", "Egreso", "Post incapacidad"],
    time: "20-40 min",
    whatsappMessage: "Hola! Requiero informacion sobre *Examenes Ocupacionales*",
  },
  {
    icon: Bone,
    title: "Valoracion Osteomuscular",
    description: "Evaluacion especializada del sistema musculo-esqueletico para trabajos fisicos.",
    includes: ["Postura", "Movilidad", "Fuerza muscular", "Riesgo de lesiones"],
    time: "20 min",
    whatsappMessage: "Hola! Necesito informacion sobre *Valoracion Osteomuscular*",
  },
  {
    icon: Mountain,
    title: "Valoracion para Trabajo en Altura",
    description: "Evaluacion medica exigida para labores en alturas con pruebas de laboratorio.",
    includes: ["Evaluacion fisica y psicologica", "Equilibrio y coordinacion", "Hemograma, perfil lipidico, glicemia"],
    time: "45 min",
    whatsappMessage: "Hola! Quisiera informacion sobre *Valoracion para Trabajo en Altura*",
  },
  {
    icon: TestTube,
    title: "Laboratorio Clinico",
    description: "Servicio de apoyo diagnostico para examenes medicos y ocupacionales.",
    includes: ["Hematologia", "Glicemia", "Perfil lipidico", "Pruebas especializadas"],
    time: "Variable",
    whatsappMessage: "Hola! Necesito informacion sobre *Laboratorio Clinico*",
  },
  {
    icon: GraduationCap,
    title: "Otros Servicios",
    description: "Servicios complementarios de formacion y evaluacion para conductores.",
    includes: ["Pruebas teorico-practicas A2, B1, C1, C2, C3", "Cursos de manejo defensivo"],
    time: "Variable",
    whatsappMessage: "Hola! Quisiera informacion sobre *Pruebas Teorico-Practicas y Cursos*",
  },
]

export function Services() {
  const handleWhatsAppClick = (message: string) => {
    const phoneNumber = "573015777603"
    const encodedMessage = encodeURIComponent(message)
    window.open(`https://wa.me/${phoneNumber}?text=${encodedMessage}`, "_blank")
  }

  return (
    <section id="servicios" className="py-24 bg-background">
      <div className="container mx-auto px-4">
        <div className="text-center mb-16">
          <p className="text-primary font-semibold tracking-wide uppercase text-sm mb-2">
            Nuestros Servicios
          </p>
          <h2 className="text-4xl md:text-5xl font-bold text-foreground mb-4 text-balance">
            Servicios Medicos Especializados
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto text-pretty">
            Evaluaciones profesionales con los mas altos estandares de calidad y tiempos de atencion rapidos
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-7xl mx-auto">
          {services.map((service, index) => {
            const Icon = service.icon
            return (
              <Card 
                key={index} 
                className="group relative overflow-hidden border-2 hover:border-primary/50 hover:shadow-xl transition-all duration-300 rounded-2xl"
              >
                <CardContent className="p-6 flex flex-col h-full">
                  {/* Icon and time */}
                  <div className="flex items-start justify-between mb-4">
                    <div className="p-3 bg-primary/10 rounded-xl group-hover:bg-primary group-hover:scale-110 transition-all duration-300">
                      <Icon className="w-6 h-6 text-primary group-hover:text-primary-foreground transition-colors" />
                    </div>
                    <div className="flex items-center gap-1 text-sm text-muted-foreground bg-secondary px-3 py-1 rounded-full">
                      <Clock className="w-4 h-4" />
                      <span>{service.time}</span>
                    </div>
                  </div>

                  {/* Content */}
                  <h3 className="text-xl font-bold text-foreground mb-2 group-hover:text-primary transition-colors">
                    {service.title}
                  </h3>
                  <p className="text-muted-foreground text-sm mb-4 leading-relaxed">
                    {service.description}
                  </p>

                  {/* Includes */}
                  <ul className="space-y-2 mb-6 flex-1">
                    {service.includes.slice(0, 4).map((item, i) => (
                      <li key={i} className="text-sm text-foreground flex items-start gap-2">
                        <ArrowRight className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  {/* CTA */}
                  <Button
                    onClick={() => handleWhatsAppClick(service.whatsappMessage)}
                    variant="outline"
                    className="w-full gap-2 rounded-xl border-2 hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Agendar
                  </Button>
                </CardContent>
              </Card>
            )
          })}
        </div>

        {/* Social media */}
        <div className="mt-16 text-center">
          <p className="text-foreground mb-4 font-medium">
            Siguenos en redes sociales para conocer horarios, promociones y novedades
          </p>
          <div className="flex justify-center gap-6">
            <a
              href="https://www.instagram.com/certificarnortebaq"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
              </svg>
              <span className="font-medium">@certificarnortebaq</span>
            </a>
            <a
              href="https://www.facebook.com/certificarnortebaq"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 2h-3a5 5 0 1 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
              </svg>
              <span className="font-medium">@certificarnortebaq</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
