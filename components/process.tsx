"use client"

import { Calendar, Building2, ClipboardCheck, FileCheck2 } from "lucide-react"

const steps = [
  {
    icon: Calendar,
    number: "01",
    title: "Agenda tu cita",
    description: "Contactanos por WhatsApp o telefono para reservar tu horario preferido",
  },
  {
    icon: Building2,
    number: "02",
    title: "Asiste al centro",
    description: "Ven a nuestras instalaciones con tu documento de identidad vigente",
  },
  {
    icon: ClipboardCheck,
    number: "03",
    title: "Realiza evaluaciones",
    description: "Completa los examenes medicos con nuestro equipo profesional",
  },
  {
    icon: FileCheck2,
    number: "04",
    title: "Obten tu certificado",
    description: "Recibe tu certificacion cargada directamente en el RUNT",
  },
]

export function Process() {
  return (
    <section className="py-24 bg-foreground text-background">
      <div className="container mx-auto px-4">
        <div className="text-center mb-16">
          <p className="text-primary font-semibold tracking-wide uppercase text-sm mb-2">
            Proceso Simple
          </p>
          <h2 className="text-4xl md:text-5xl font-bold mb-4 text-balance">
            Como Funciona?
          </h2>
          <p className="text-lg opacity-80 max-w-2xl mx-auto text-pretty">
            Tu certificado medico listo en 4 sencillos pasos
          </p>
        </div>

        <div className="max-w-6xl mx-auto">
          {/* Desktop horizontal timeline */}
          <div className="hidden lg:block">
            <div className="relative">
              {/* Connecting line */}
              <div className="absolute top-16 left-0 right-0 h-0.5 bg-primary/30" />
              
              <div className="grid grid-cols-4 gap-8">
                {steps.map((step, index) => {
                  const Icon = step.icon
                  return (
                    <div key={index} className="relative text-center">
                      {/* Icon circle */}
                      <div className="relative z-10 w-32 h-32 bg-card rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg border-4 border-primary">
                        <Icon className="w-12 h-12 text-primary" />
                      </div>
                      
                      {/* Step number */}
                      <div className="absolute -top-2 -right-2 w-10 h-10 bg-primary rounded-full flex items-center justify-center text-primary-foreground font-bold text-sm shadow-lg z-20">
                        {step.number}
                      </div>
                      
                      <h3 className="text-xl font-bold mb-2">{step.title}</h3>
                      <p className="text-sm opacity-80 leading-relaxed">{step.description}</p>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Mobile vertical timeline */}
          <div className="lg:hidden space-y-8">
            {steps.map((step, index) => {
              const Icon = step.icon
              return (
                <div key={index} className="flex gap-6">
                  <div className="relative">
                    <div className="w-16 h-16 bg-card rounded-xl flex items-center justify-center shadow-lg">
                      <Icon className="w-8 h-8 text-primary" />
                    </div>
                    <div className="absolute -top-1 -right-1 w-6 h-6 bg-primary rounded-full flex items-center justify-center text-primary-foreground font-bold text-xs">
                      {index + 1}
                    </div>
                    {index < steps.length - 1 && (
                      <div className="absolute top-16 left-1/2 w-0.5 h-8 bg-primary/30 -translate-x-1/2" />
                    )}
                  </div>
                  <div className="flex-1 pt-2">
                    <h3 className="text-lg font-bold mb-1">{step.title}</h3>
                    <p className="text-sm opacity-80">{step.description}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
