/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ['pdf-parse', 'mammoth', 'xlsx', 'pdfkit', 'docx'],
  // Fonts are read from disk when the assistant generates a PDF
  outputFileTracingIncludes: {
    '/api/ai/**': ['./lib/server/ai/fonts/*.woff'],
  },
}

export default nextConfig
