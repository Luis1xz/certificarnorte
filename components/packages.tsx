"use client"

import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Leaf, Car, Factory, Beer, FlaskConical, Dna, Briefcase, Stethoscope, ClipboardList, MessageCircle, CheckCircle2 } from "lucide-react"
import { useEffect, useRef, useState } from "react"

const packages = [
  {
    icon: Leaf,
    name: "Paquete Jardinero",
    description: "Para trabajadores expuestos a quimicos, esfuerzo fisico y ambientes abiertos.",
    includes: ["Examen osteomuscular", "Visiometria", "Audiometria", "Colinesterasa", "Hemograma", "Espirometria"],
    idealFor: "Jardineros, operarios agricolas, mantenimiento",
    whatsappMessage: "Hola! Me interesa el *Paquete Jardinero* para evaluacion ocupacional.",
  },
  {
    icon: Car,
    name: "Paquete Conductor",
    description: "Evaluacion completa para conductores y personal de transporte.",
    includes: ["Prueba psicosensometrica", "Toxicologia (marihuana)", "Toxicologia (cocaina)", "Prueba de alcohol", "Examen ocupacional"],
    idealFor: "Conductores, mensajeros, transporte",
    whatsappMessage: "Hola! Necesito informacion sobre el *Paquete Conductor*.",
  },
  {
    icon: Factory,
    name: "Paquete Operario Industrial",
    description: "Evaluacion completa para personal de produccion y manufactura.",
    includes: ["Hemograma", "Perfil lipidico", "Glicemia", "Acido urico"],
    idealFor: "Operarios de planta, fabricas, bodegas",
    whatsappMessage: "Hola! Me interesa el *Paquete Operario Industrial*.",
  },
  {
    icon: Beer,
    name: "Paquete Alcohol y Toxicologia",
    description: "Control preventivo de consumo de sustancias.",
    includes: ["Prueba de alcohol", "Toxicologia (marihuana y cocaina)"],
    idealFor: "Empresas con politicas de consumo cero",
    whatsappMessage: "Hola! Necesito el *Paquete Alcohol y Toxicologia Basico*.",
  },
  {
    icon: FlaskConical,
    name: "Paquete Clinico Integral",
    description: "Evaluacion clinica general y control de infecciones.",
    includes: ["KOH de unas", "Gram de garganta", "Coprologico"],
    idealFor: "Manipuladores de alimentos, sector salud",
    whatsappMessage: "Hola! Requiero informacion sobre el *Paquete Clinico Integral*.",
  },
  {
    icon: Dna,
    name: "Paquete Metabolico y Toxicologia",
    description: "Evaluacion metabolica con control de sustancias.",
    includes: ["Alcohol", "Toxicologia", "Glicemia", "Perfil lipidico"],
    idealFor: "Personal administrativo y operativo",
    whatsappMessage: "Hola! Me interesa el *Paquete Metabolico y Toxicologia*.",
  },
  {
    icon: Briefcase,
    name: "Paquete Ejecutivo Integral",
    description: "Evaluacion completa de alto nivel para directivos.",
    includes: ["Alcohol", "Toxicologia", "Perfil lipidico", "Optometria", "Fonoaudiologia", "Medico ocupacional"],
    idealFor: "Cargos administrativos, ejecutivos",
    whatsappMessage: "Hola! Requiero el *Paquete Ejecutivo Integral*.",
  },
  {
    icon: Stethoscope,
    name: "Paquete Funcion Renal",
    description: "Seguimiento clinico enfocado en funcion renal.",
    includes: ["Hemograma", "BUN", "Creatinina", "Glicemia"],
    idealFor: "Seguimiento medico y controles periodicos",
    whatsappMessage: "Hola! Necesito informacion del *Paquete Funcion Renal*.",
  },
  {
    icon: ClipboardList,
    name: "Paquete Clinico Avanzado",
    description: "Evaluacion medica amplia para control general.",
    includes: ["Hemograma", "Perfil lipidico", "Glicemia", "Alcohol", "VDRL", "Creatinina", "Urea", "Rayos X"],
    idealFor: "Chequeos ocupacionales completos",
    whatsappMessage: "Hola! Me interesa el *Paquete Clinico Avanzado*.",
  },
]

function PackageCard({ pkg, index }: { pkg: (typeof packages)[0]; index: number }) {
  const [isVisible, setIsVisible] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setTimeout(() => setIsVisible(true), index * 80)
          observer.disconnect()
        }
      },
      { threshold: 0.1 },
    )

    if (cardRef.current) {
      observer.observe(cardRef.current)
    }

    return () => observer.disconnect()
  }, [index])

  const handleWhatsAppClick = () => {
    const phoneNumber = "573015777603"
    const message = encodeURIComponent(pkg.whatsappMessage)
    window.open(`https://wa.me/${phoneNumber}?text=${message}`, "_blank")
  }

  const Icon = pkg.icon

  return (
    <div
      ref={cardRef}
      className={`transition-all duration-500 ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}
    >
      <Card className="group h-full p-6 hover:shadow-2xl transition-all duration-300 border-2 hover:border-primary/50 bg-card rounded-2xl">
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-start gap-4 mb-4">
            <div className="p-3 bg-primary/10 rounded-xl group-hover:bg-primary group-hover:scale-110 transition-all duration-300">
              <Icon className="w-7 h-7 text-primary group-hover:text-primary-foreground transition-colors" />
            </div>
            <div className="flex-1">
              <h3 className="text-xl font-bold text-foreground group-hover:text-primary transition-colors">
                {pkg.name}
              </h3>
              <p className="text-sm text-muted-foreground mt-1">{pkg.description}</p>
            </div>
          </div>

          {/* Includes */}
          <div className="mb-4 flex-1">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Incluye:</p>
            <ul className="space-y-1.5">
              {pkg.includes.map((item, i) => (
                <li key={i} className="text-sm text-foreground flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Ideal for */}
          <div className="mb-4 p-3 bg-secondary rounded-xl">
            <p className="text-xs font-medium text-muted-foreground">Ideal para:</p>
            <p className="text-sm text-foreground font-medium">{pkg.idealFor}</p>
          </div>

          {/* CTA */}
          <Button
            onClick={handleWhatsAppClick}
            className="w-full gap-2 rounded-xl"
          >
            <MessageCircle className="w-4 h-4" />
            Solicitar Paquete
          </Button>
        </div>
      </Card>
    </div>
  )
}

export function Packages() {
  const handleCustomPackage = () => {
    const phoneNumber = "573015777603"
    const message = encodeURIComponent("Hola! Necesito informacion sobre paquetes personalizados para mi empresa.")
    window.open(`https://wa.me/${phoneNumber}?text=${message}`, "_blank")
  }

  return (
    <section id="paquetes" className="py-24 bg-secondary/30">
      <div className="container mx-auto px-4">
        <div className="text-center mb-16">
          <p className="text-primary font-semibold tracking-wide uppercase text-sm mb-2">
            Soluciones Empresariales
          </p>
          <h2 className="text-4xl md:text-5xl font-bold text-foreground mb-4 text-balance">
            Paquetes Ocupacionales y Clinicos
          </h2>
          <p className="text-lg text-muted-foreground max-w-3xl mx-auto text-pretty">
            Evaluaciones medicas disenadas especificamente para cada perfil laboral. 
            Seleccione el paquete que mejor se adapte a sus necesidades empresariales.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-7xl mx-auto">
          {packages.map((pkg, index) => (
            <PackageCard key={index} pkg={pkg} index={index} />
          ))}
        </div>

        <div className="text-center mt-12">
          <p className="text-muted-foreground mb-4">Necesita un paquete personalizado para su empresa?</p>
          <Button
            onClick={handleCustomPackage}
            variant="outline"
            size="lg"
            className="gap-2 rounded-xl border-2 hover:bg-primary hover:text-primary-foreground hover:border-primary"
          >
            <MessageCircle className="w-5 h-5" />
            Solicitar Paquete Personalizado
          </Button>
        </div>
      </div>
    </section>
  )
}
