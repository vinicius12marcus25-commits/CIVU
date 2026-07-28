import './globals.css'
import 'leaflet/dist/leaflet.css'
import { Toaster } from '@/components/ui/sonner'

export const metadata = {
  title: 'CIVU - Cidadania Urbana Colaborativa',
  description: 'Registre, acompanhe e resolva ocorrências urbanas com sua comunidade',
}

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body className="antialiased">
        {children}
        <Toaster position="top-right" richColors />
      </body>
    </html>
  )
}
