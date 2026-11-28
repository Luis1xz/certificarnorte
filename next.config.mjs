/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [{
      source: "/",
      has: [{ type: "host", value: "certificados.certificarnorte.co" }],
      destination: "/panel",
      permanent: false,
    }]
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
