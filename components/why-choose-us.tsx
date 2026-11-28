import { Zap, Users, ShieldCheck, MapPin, Clock, Award } from "lucide-react"

const benefits = [
  {
    icon: ShieldCheck,
    title: "Centro Autorizado ONAC",
    description: "Acreditacion oficial que garantiza procesos confiables y certificados validos",
  },
  {
    icon: Zap,
    title: "Atencion Rapida",
    description: "Sin largas filas. Tu certificacion lista en menos de 30 minutos",
  },
  {
    icon: Users,
    title: "Personal Certificado",
    description: "Equipo medico altamente calificado y en constante capacitacion",
  },
  {
    icon: Clock,
    title: "Horarios Flexibles",
    description: "Atendemos de lunes a sabado desde las 7:00 AM para tu comodidad",
  },
  {
    icon: MapPin,
    title: "Ubicacion Estrategica",
    description: "Facil acceso en el Barrio Las Mercedes, Barranquilla",
  },
  {
    icon: Award,
    title: "100% Legal y Seguro",
    description: "Todos los certificados se cargan directamente al sistema RUNT",
  },
]

export function WhyChooseUs() {
  return (
    <section className="py-24 bg-secondary/30">
      <div className="container mx-auto px-4">
        <div className="text-center mb-16">
          <p className="text-primary font-semibold tracking-wide uppercase text-sm mb-2">
            Nuestras Ventajas
          </p>
          <h2 className="text-4xl md:text-5xl font-bold text-foreground mb-4 text-balance">
            Por Que Elegir Certificar Norte?
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto text-pretty">
            Somos tu mejor opcion para obtener tu certificacion medica de manera rapida, segura y legal
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {benefits.map((benefit, index) => {
            const Icon = benefit.icon
            return (
              <div
                key={index}
                className="group p-6 rounded-2xl bg-card border-2 hover:border-primary/50 hover:shadow-lg transition-all duration-300"
              >
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-primary/10 rounded-xl group-hover:bg-primary transition-colors duration-300">
                    <Icon className="w-6 h-6 text-primary group-hover:text-primary-foreground transition-colors" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-foreground mb-2 group-hover:text-primary transition-colors">
                      {benefit.title}
                    </h3>
                    <p className="text-muted-foreground text-sm leading-relaxed">
                      {benefit.description}
                    </p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
