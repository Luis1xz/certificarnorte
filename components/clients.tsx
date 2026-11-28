"use client"

import { useEffect, useRef } from "react"

const clients = [
  {
    name: "Risk Prevention IPS",
    logo: "/images/risk-prevention-removebg-preview.png",
  },
  {
    name: "Ecosembrar",
    logo: "/images/ecosambrar-removebg-preview.png",
  },
  {
    name: "Movescol",
    logo: "/images/movescol-7d.png",
  },
  {
    name: "Mercadatos",
    logo: "/images/mercadatos-removebg-preview.png",
  },
  {
    name: "Biobac",
    logo: "/images/biobac-removebg-preview.png",
  },
  {
    name: "Cootransporcar",
    logo: "/images/cootransporcar.png",
  },
  {
    name: "MADSS",
    logo: "/images/madss-20new.png",
  },
  {
    name: "Medikcorp",
    logo: "/images/medikcorp-20new.png",
  },
  {
    name: "Movilizate",
    logo: "/images/movilizate-removebg-preview.png",
  },
  {
    name: "Colegio San Francisco",
    logo: "/images/san-20francisco.png",
  },
]

export function Clients() {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const scrollContainer = scrollRef.current
    if (!scrollContainer) return

    let animationId: number
    let scrollPosition = 0
    const scrollSpeed = 0.5

    const animate = () => {
      scrollPosition += scrollSpeed
      if (scrollPosition >= scrollContainer.scrollWidth / 2) {
        scrollPosition = 0
      }
      scrollContainer.scrollLeft = scrollPosition
      animationId = requestAnimationFrame(animate)
    }

    animationId = requestAnimationFrame(animate)

    return () => cancelAnimationFrame(animationId)
  }, [])

  return (
    <section className="py-16 bg-secondary/30 overflow-hidden">
      <div className="container mx-auto px-4 mb-10">
        <div className="text-center">
          <p className="text-primary font-semibold tracking-wide uppercase text-sm mb-2">
            Confianza Empresarial
          </p>
          <h2 className="text-3xl md:text-4xl font-bold text-foreground text-balance">
            Empresas que Confian en Nosotros
          </h2>
        </div>
      </div>

      {/* Infinite scroll container */}
      <div 
        ref={scrollRef}
        className="flex gap-12 overflow-hidden whitespace-nowrap"
        style={{ scrollBehavior: "auto" }}
      >
        {/* Duplicate logos for infinite scroll effect */}
        {[...clients, ...clients].map((client, index) => (
          <div
            key={index}
            className="flex-shrink-0 flex items-center justify-center px-8 py-6 bg-card rounded-2xl border shadow-sm hover:shadow-md transition-all duration-300"
          >
            <img
              src={client.logo || "/placeholder.svg"}
              alt={client.name}
              className="h-14 w-auto object-contain opacity-70 hover:opacity-100 transition-opacity duration-300"
            />
          </div>
        ))}
      </div>

      <div className="container mx-auto px-4 mt-10">
        <p className="text-center text-muted-foreground">
          Mas de 50 empresas del sector transporte, salud e industria confian en nuestros servicios
        </p>
      </div>
    </section>
  )
}
