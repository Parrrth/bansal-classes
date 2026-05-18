import './globals.css'
import { Inter } from 'next/font/google'
import type { Metadata } from 'next'
import { GlobalConfigProvider } from '@/context/GlobalConfigContext'
import { AppLoadingGate } from '@/components/AppLoadingGate'

const inter = Inter({ subsets: ['latin'] })

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <GlobalConfigProvider>
          <AppLoadingGate>{children}</AppLoadingGate>
        </GlobalConfigProvider>
      </body>
    </html>
  )
}
