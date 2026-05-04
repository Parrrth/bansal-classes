import './globals.css'
import { Inter } from 'next/font/google'
import { GlobalConfigProvider } from '@/context/GlobalConfigContext'

const inter = Inter({ subsets: ['latin'] })

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <GlobalConfigProvider>{children}</GlobalConfigProvider>
      </body>
    </html>
  )
}
