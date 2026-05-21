// lib/pdf/renderReceiptPdf.tsx
// .tsx extension so JSX is valid here. Called from the API route (.ts).
import React from 'react'
import { renderToBuffer } from '@react-pdf/renderer'
import FeeReceiptDocument, { FeeReceiptData } from '@/components/pdf/FeeReceiptDocument'

export async function renderReceiptPdf(data: FeeReceiptData): Promise<Buffer> {
  return renderToBuffer(<FeeReceiptDocument data={data} />)
}
